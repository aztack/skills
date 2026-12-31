"""Local-only learning ledger. One versioned JSON document per topic."""
import argparse
import json
import os
import re
import sys
import tempfile
from contextlib import contextmanager
from datetime import date
from pathlib import Path

SCHEMA = json.loads((Path(__file__).resolve().parents[1] / "references" /
                     "event.schema.json").read_text(encoding="utf-8"))
SLUG = SCHEMA["properties"]["id"]["pattern"]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def slug(value):
    require(isinstance(value, str) and re.fullmatch(SLUG, value), "invalid identifier")
    return value


def day(value):
    require(isinstance(value, str) and date.fromisoformat(value).isoformat() == value,
            "expected YYYY-MM-DD")
    return value


def validate(event):
    require(isinstance(event, dict), "expected one event object")
    props = SCHEMA["properties"]
    require(set(SCHEMA["required"]) <= event.keys() <= props.keys(), "invalid fields")
    for key, val in event.items():
        spec = props[key]
        if key == "related":
            require(isinstance(val, list) and len(val) <= spec["maxItems"],
                    "invalid related topics")
            for item in val:
                slug(item)
            require(len(set(val)) == len(val), "duplicate related topic")
        elif "enum" in spec:
            require(val in spec["enum"], "invalid " + key)
        elif key in ("date", "next_review"):
            if key == "date" or val is not None:
                day(val)
        elif key in ("id", "supersedes"):
            slug(val)
        else:
            require(isinstance(val, str) and val.strip() and len(val) <= spec["maxLength"],
                    "invalid " + key)
    if event["kind"] in ("self-report", "exposure") or event["hint"] == "demo":
        require(event["result"] == "unassessed", "self-report/exposure/demo cannot be graded")


def unique_fields(pairs):
    data = dict(pairs)
    require(len(data) == len(pairs), "duplicate JSON key")
    return data


def parse(text):
    return json.loads(text, object_pairs_hook=unique_fields)


def active(events):
    live = {}
    seen = set()
    for event in events:
        validate(event)
        key = event["id"]
        require(key not in seen, "duplicate event id")
        if "supersedes" in event:
            old = event["supersedes"]
            require(old in live, "correction must target an active earlier event")
            del live[old]
        live[key] = event
        seen.add(key)
    return sorted(live.values(), key=lambda e: e["date"])


def location():
    configured = os.environ.get("KNOWLEDGE_LEDGER_HOME")
    root = Path(configured).expanduser() if configured is not None else (
        Path.home() / ".local" / "share" / "knowledge-ledger")
    require(root.is_absolute(), "KNOWLEDGE_LEDGER_HOME must be absolute")
    root = root.resolve()
    script = Path(__file__).resolve()
    require(not script.is_relative_to(root) and not root.is_relative_to(script.parents[1]),
            "use a separate ledger outside the skills repository")
    target = root / "ledger" / "v1" / "topics"
    for directory in (root, *root.parents):
        require(not (directory / ".claude-plugin" / "marketplace.json").exists(),
                "refusing to store learning data in a skills marketplace")
    require(target.resolve() == target, "symlink in ledger path")
    return target


def load(path):
    require(not path.is_symlink(), "refusing symlink")
    topic = slug(path.stem)
    if not path.exists():
        return {"version": 1, "topic": topic, "events": []}
    doc = parse(path.read_text(encoding="utf-8"))
    require(isinstance(doc, dict) and set(doc) == {"version", "topic", "events"}
            and type(doc["version"]) is int and doc["version"] == 1
            and doc["topic"] == topic and isinstance(doc["events"], list),
            "unsupported ledger format or wrong topic")
    active(doc["events"])
    return doc


@contextmanager
def lock(path):
    guard = path.with_suffix(".lock")
    try:
        guard.mkdir(mode=0o700)
    except FileExistsError:
        raise ValueError("ledger busy, retry after checking active writers") from None
    try:
        yield
    finally:
        guard.rmdir()


def add(path, event):
    validate(event)
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    with lock(path):
        doc = load(path)
        for old in doc["events"]:
            if old["id"] == event["id"]:
                require(old == event, "event id conflict")
                return "unchanged"
        doc["events"].append(event)
        active(doc["events"])
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
            tmp = Path(stream.name)
        try:
            tmp.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            tmp.replace(path)
        finally:
            tmp.unlink(missing_ok=True)
    return "saved locally"


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    commands.add_parser("path")
    commands.add_parser("add").add_argument("topic")
    show = commands.add_parser("show")
    show.add_argument("topic")
    show.add_argument("--history", action="store_true")
    commands.add_parser("due").add_argument("--on", default=date.today().isoformat())
    args = cli.parse_args()
    directory = location()
    if args.command == "path":
        print(directory)
        return
    if args.command == "due":
        cutoff = day(args.on)
        result = []
        for file in sorted(directory.glob("*.json")):
            events = active(load(file)["events"])
            due = next((e["next_review"] for e in reversed(events) if "next_review" in e), None)
            if due and due <= cutoff:
                result.append({"topic": file.stem, "next_review": due})
        result.sort(key=lambda row: row["next_review"])
    else:
        path = directory / (slug(args.topic) + ".json")
        if args.command == "add":
            print(add(path, parse(sys.stdin.read())))
            return
        result = load(path)
        if not args.history:
            result["events"] = active(result["events"])
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        sys.exit(f"Ledger error: {error}")
