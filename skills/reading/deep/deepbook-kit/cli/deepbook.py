#!/usr/bin/env python3
"""
DeepBook Kit CLI (zero third-party dependencies, Python 3 stdlib only).

Independent, versioned GitBook-style reader builder & lifecycle tool for
code repositories, e-books, document corpora, and any text-based knowledge.

Subcommands:
  validate       Validate book.json structure, diagram links, and cognitive budget.
  build          Compile book.json (+ optional user-state.json) into a single offline HTML book.
  extract        Extract book.json, user-state.json, and open feedback Markdown from HTML or JSON.
  upgrade        Recompile existing HTML book(s) with the latest Reader UI/bugfixes while preserving
                 all book content and embedded comments/questions/AI replies.
  resolve-state  Apply AI replies (replies.json) into user-state.json and mark items resolved.
  export-md      Export book.json as clean Markdown + Mermaid.
  dev            Run a live-rebuilding local HTTP dev server for iterating on reader/ CSS & JS.
"""

from __future__ import annotations

import argparse
import datetime
import html as html_mod
import http.server
import json
import re
import socketserver
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

KIT_DIR = Path(__file__).resolve().parent.parent
READER_DIR = KIT_DIR / "reader"
VERSION_FILE = KIT_DIR / "VERSION"

STYLE_ORDER = ["tokens.css", "layout.css", "components.css"]
VALID_TONES = {"teal", "blue", "indigo", "amber", "rose", "emerald", "slate"}
VALID_SOURCE_KINDS = {"repo", "ebook", "docs", "corpus"}
VALID_BLOCK_TYPES = {"markdown", "callout", "code", "quote", "table", "kv", "diagram"}


def get_runtime_version() -> str:
    if VERSION_FILE.exists():
        return VERSION_FILE.read_text(encoding="utf-8").strip() or "1.0.0"
    return "1.0.0"


def now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).astimezone().isoformat(timespec="seconds")


def safe_json_for_script(obj: Any) -> str:
    raw = json.dumps(obj, ensure_ascii=False, indent=2)
    return (
        raw.replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def load_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise SystemExit(f"ERROR: Failed to parse JSON {path}: {exc}")


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def bundle_styles() -> str:
    styles_dir = READER_DIR / "styles"
    parts: List[str] = []
    seen: Set[str] = set()
    for name in STYLE_ORDER:
        p = styles_dir / name
        if p.exists():
            parts.append(p.read_text(encoding="utf-8").strip())
            seen.add(name)
    for p in sorted(styles_dir.glob("*.css")):
        if p.name not in seen:
            parts.append(p.read_text(encoding="utf-8").strip())
    return "\n\n".join(parts)


def bundle_runtime_js() -> str:
    src_dir = READER_DIR / "src"
    files = sorted(src_dir.glob("*.js"))
    if not files:
        raise SystemExit(f"ERROR: No JS modules found in {src_dir}")
    chunks = [f.read_text(encoding="utf-8").strip() for f in files]
    return '(function () {\n  "use strict";\n\n' + "\n\n".join(chunks) + "\n})();"


def render_html(book: Dict[str, Any], user_state: Optional[Dict[str, Any]] = None) -> str:
    if not user_state:
        user_state = {
            "schemaVersion": 1,
            "bookId": book.get("bookId", "default"),
            "updatedAt": None,
            "annotations": [],
            "deletedIds": [],
            "readChapters": [],
            "prefs": {"theme": "light", "fontSize": 15, "drawerWidth": 392},
        }
    template = (READER_DIR / "template.html").read_text(encoding="utf-8")
    runtime_ver = get_runtime_version()
    title = html_mod.escape(str(book.get("title", "DeepBook")))
    return (
        template.replace("{{TITLE}}", title)
        .replace("{{RUNTIME_VERSION}}", html_mod.escape(runtime_ver))
        .replace("{{STYLES}}", bundle_styles())
        .replace("{{BOOK_JSON}}", safe_json_for_script(book))
        .replace("{{USER_STATE_JSON}}", safe_json_for_script(user_state))
        .replace("{{RUNTIME_JS}}", bundle_runtime_js())
    )


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------
def validate_diagram(
    diag: Any,
    ctx: str,
    chapter_map: Dict[str, Dict[str, Any]],
    chapter_section_ids: Dict[str, Set[str]],
    owner_chapter_id: str,
    errors: List[str],
    warnings: List[str],
) -> None:
    if not isinstance(diag, dict):
        errors.append(f"{ctx}: diagram must be an object")
        return
    kind = diag.get("kind")
    if kind not in {"layered-stack", "layer-arch", "flow-walkthrough"}:
        errors.append(f"{ctx}: unsupported diagram kind {kind!r}")
        return

    if kind == "layered-stack":
        layers = diag.get("layers")
        if not isinstance(layers, list) or len(layers) == 0:
            errors.append(f"{ctx}: layered-stack must define non-empty 'layers'")
            return
        if len(layers) > 6:
            warnings.append(f"{ctx}: global layered-stack has {len(layers)} layers (recommended 3-6 for memorability)")
        node_ids: Set[str] = set()
        for idx, layer in enumerate(layers):
            lctx = f"{ctx}.layers[{idx}]"
            if not isinstance(layer, dict):
                errors.append(f"{lctx}: must be an object")
                continue
            if not layer.get("id"):
                errors.append(f"{lctx}: missing 'id'")
            ch_id = layer.get("chapterId")
            if ch_id:
                if ch_id not in chapter_map:
                    errors.append(f"{lctx}: chapterId {ch_id!r} does not match any chapter")
                elif chapter_map[ch_id].get("type") != "layer":
                    warnings.append(f"{lctx}: chapterId {ch_id!r} is not of type 'layer'")
            else:
                warnings.append(f"{lctx}: missing 'chapterId' linking layer band to its dedicated chapter")
            nodes = layer.get("nodes") or []
            if not isinstance(nodes, list) or len(nodes) == 0:
                warnings.append(f"{lctx}: layer has no nodes")
            elif len(nodes) > 6:
                warnings.append(f"{lctx} ({layer.get('name')}): {len(nodes)} nodes exceeds cognitive budget (<=6 recommended)")
            for n in nodes:
                if not isinstance(n, dict) or not n.get("id") or not n.get("label"):
                    errors.append(f"{lctx}: each node needs 'id' and 'label'")
                    continue
                if n["id"] in node_ids:
                    errors.append(f"{lctx}: duplicate node id {n['id']!r}")
                node_ids.add(n["id"])
                sec_id = n.get("sectionId")
                if sec_id and ch_id and ch_id in chapter_section_ids:
                    if sec_id not in chapter_section_ids[ch_id]:
                        warnings.append(f"{lctx}.node({n['id']}): sectionId {sec_id!r} not found in chapter {ch_id!r}")
        for cc in diag.get("crossCutting") or []:
            if isinstance(cc, dict) and cc.get("id"):
                if cc["id"] in node_ids:
                    errors.append(f"{ctx}.crossCutting: duplicate id {cc['id']!r}")
                node_ids.add(cc["id"])
        flows = diag.get("flows") or []
        if len(flows) > 12:
            warnings.append(f"{ctx}: {len(flows)} inter-layer flows (recommended <=12 to keep overview clean)")
        for fidx, fl in enumerate(flows):
            if not isinstance(fl, dict):
                errors.append(f"{ctx}.flows[{fidx}]: must be an object")
                continue
            if fl.get("from") not in node_ids:
                errors.append(f"{ctx}.flows[{fidx}]: 'from' {fl.get('from')!r} not found in diagram nodes")
            if fl.get("to") not in node_ids:
                errors.append(f"{ctx}.flows[{fidx}]: 'to' {fl.get('to')!r} not found in diagram nodes")

    elif kind == "layer-arch":
        columns = diag.get("columns")
        if not isinstance(columns, list) or len(columns) == 0:
            errors.append(f"{ctx}: layer-arch must define non-empty 'columns'")
            return
        if len(columns) > 4:
            warnings.append(f"{ctx}: {len(columns)} columns (recommended 2-4 columns for readability)")
        all_ids: Set[str] = set()
        for portal_key in ("upstream", "downstream"):
            for p in diag.get(portal_key) or []:
                if not isinstance(p, dict) or not p.get("id") or not p.get("label"):
                    errors.append(f"{ctx}.{portal_key}: portal needs 'id' and 'label'")
                    continue
                if p["id"] in all_ids:
                    errors.append(f"{ctx}.{portal_key}: duplicate id {p['id']!r}")
                all_ids.add(p["id"])
                if p.get("chapterId") and p["chapterId"] not in chapter_map:
                    errors.append(f"{ctx}.{portal_key}({p['id']}): chapterId {p['chapterId']!r} not found")
        comp_count = 0
        for cidx, col in enumerate(columns):
            cctx = f"{ctx}.columns[{cidx}]"
            if not isinstance(col, dict):
                errors.append(f"{cctx}: must be an object")
                continue
            nodes = col.get("nodes") or []
            if not isinstance(nodes, list) or len(nodes) == 0:
                warnings.append(f"{cctx}: column has no nodes")
            for n in nodes:
                comp_count += 1
                if not isinstance(n, dict) or not n.get("id") or not n.get("label"):
                    errors.append(f"{cctx}: node needs 'id' and 'label'")
                    continue
                if n["id"] in all_ids:
                    errors.append(f"{cctx}: duplicate node id {n['id']!r}")
                all_ids.add(n["id"])
                sec_id = n.get("sectionId")
                if sec_id and sec_id not in chapter_section_ids.get(owner_chapter_id, set()):
                    warnings.append(f"{cctx}.node({n['id']}): sectionId {sec_id!r} not found in chapter {owner_chapter_id!r}")
        if comp_count > 10:
            warnings.append(f"{ctx}: layer-arch has {comp_count} nodes (recommended 4-9 for memorability)")
        for eidx, e in enumerate(diag.get("edges") or []):
            if not isinstance(e, dict):
                errors.append(f"{ctx}.edges[{eidx}]: must be an object")
                continue
            if e.get("from") not in all_ids:
                errors.append(f"{ctx}.edges[{eidx}]: 'from' {e.get('from')!r} not found")
            if e.get("to") not in all_ids:
                errors.append(f"{ctx}.edges[{eidx}]: 'to' {e.get('to')!r} not found")

    elif kind == "flow-walkthrough":
        lanes = diag.get("lanes")
        steps = diag.get("steps")
        if not isinstance(lanes, list) or len(lanes) == 0:
            errors.append(f"{ctx}: flow-walkthrough needs non-empty 'lanes'")
            return
        if not isinstance(steps, list) or len(steps) == 0:
            errors.append(f"{ctx}: flow-walkthrough needs non-empty 'steps'")
            return
        lane_ids = {ln.get("id") for ln in lanes if isinstance(ln, dict) and ln.get("id")}
        for sidx, st in enumerate(steps):
            if not isinstance(st, dict):
                errors.append(f"{ctx}.steps[{sidx}]: must be an object")
                continue
            if not st.get("id") or not st.get("actor") or not st.get("action"):
                errors.append(f"{ctx}.steps[{sidx}]: step needs 'id', 'actor', and 'action'")
            if st.get("lane") not in lane_ids:
                errors.append(f"{ctx}.steps[{sidx}]: lane {st.get('lane')!r} not found in lanes")


def validate_book(book: Any) -> Tuple[List[str], List[str]]:
    errors: List[str] = []
    warnings: List[str] = []

    if not isinstance(book, dict):
        return ["Root book.json must be a JSON object"], []

    for req in ("bookId", "title", "chapters"):
        if not book.get(req):
            errors.append(f"Missing required top-level field: '{req}'")

    book_id = book.get("bookId", "")
    if book_id and not re.match(r"^[a-z0-9][a-z0-9_-]{1,63}$", str(book_id)):
        warnings.append(f"bookId {book_id!r} should be lowercase alphanumeric with hyphens/underscores")

    if isinstance(book.get("source"), dict):
        sk = book["source"].get("kind", "corpus")
        if sk not in VALID_SOURCE_KINDS:
            warnings.append(f"source.kind {sk!r} is not one of {sorted(VALID_SOURCE_KINDS)}")
    elif not isinstance(book.get("repo"), dict):
        warnings.append("Recommend setting top-level 'source' metadata ({kind, name, version, ref, scope})")

    if not isinstance(book.get("version"), int) or book.get("version", 0) < 1:
        warnings.append("Top-level 'version' should be a positive integer (defaulting to 1)")

    if not isinstance(book.get("mentalModel"), dict) or not book["mentalModel"].get("oneLiner"):
        warnings.append("Top-level 'mentalModel.oneLiner' is strongly recommended for instant recall")

    chapters = book.get("chapters")
    if not isinstance(chapters, list) or len(chapters) == 0:
        errors.append("'chapters' must be a non-empty array")
        return errors, warnings

    chapter_map: Dict[str, Dict[str, Any]] = {}
    chapter_section_ids: Dict[str, Set[str]] = {}
    for idx, ch in enumerate(chapters):
        if not isinstance(ch, dict):
            errors.append(f"chapters[{idx}] must be an object")
            continue
        cid = ch.get("id")
        if not cid:
            errors.append(f"chapters[{idx}] missing 'id'")
            continue
        if cid in chapter_map:
            errors.append(f"Duplicate chapter id: {cid!r}")
        chapter_map[cid] = ch
        sec_ids: Set[str] = set()
        for sidx, sec in enumerate(ch.get("sections") or []):
            if isinstance(sec, dict) and sec.get("id"):
                if sec["id"] in sec_ids:
                    errors.append(f"chapters[{idx}] ({cid}): duplicate section id {sec['id']!r}")
                sec_ids.add(sec["id"])
            else:
                errors.append(f"chapters[{idx}].sections[{sidx}] missing 'id'")
        chapter_section_ids[cid] = sec_ids

    overview_chapters = [c for c in chapters if isinstance(c, dict) and c.get("type") == "overview"]
    layer_chapters = [c for c in chapters if isinstance(c, dict) and c.get("type") == "layer"]

    if len(overview_chapters) == 0:
        errors.append("Book must contain an 'overview' chapter with a global 'layered-stack' diagram")
    elif len(overview_chapters) > 1:
        warnings.append(f"Book contains {len(overview_chapters)} overview chapters (usually 1 is cleanest)")

    if len(layer_chapters) == 0:
        errors.append("Book must contain at least one 'layer' chapter")

    for idx, ch in enumerate(chapters):
        if not isinstance(ch, dict):
            continue
        cid = ch.get("id", f"index-{idx}")
        ctype = ch.get("type", "")
        ctx = f"chapter({cid})"

        if not ch.get("title"):
            errors.append(f"{ctx}: missing 'title'")
        if ch.get("tone") and ch["tone"] not in VALID_TONES:
            warnings.append(f"{ctx}: unknown tone {ch['tone']!r}, expected one of {sorted(VALID_TONES)}")

        diag = ch.get("diagram")
        if ctype == "overview":
            if not diag or diag.get("kind") != "layered-stack":
                errors.append(f"{ctx}: overview chapter must include a top-level 'diagram' with kind='layered-stack'")
        elif ctype == "layer":
            if not ch.get("mentalModel") or not ch["mentalModel"].get("oneLiner"):
                warnings.append(f"{ctx}: layer chapter should have a 30-second 'mentalModel.oneLiner'")
            if not diag or diag.get("kind") != "layer-arch":
                errors.append(f"{ctx}: every layer chapter MUST open with a 'diagram' of kind='layer-arch'")

        if diag:
            validate_diagram(diag, f"{ctx}.diagram", chapter_map, chapter_section_ids, cid, errors, warnings)

        evidence_count = 0
        for sidx, sec in enumerate(ch.get("sections") or []):
            sctx = f"{ctx}.section({sec.get('id', sidx)})"
            if not sec.get("title"):
                errors.append(f"{sctx}: missing 'title'")
            for bidx, blk in enumerate(sec.get("blocks") or []):
                bctx = f"{sctx}.blocks[{bidx}]"
                if not isinstance(blk, dict) or blk.get("type") not in VALID_BLOCK_TYPES:
                    errors.append(f"{bctx}: invalid block type {blk.get('type') if isinstance(blk, dict) else blk!r}")
                    continue
                btype = blk["type"]
                if btype == "code":
                    evidence_count += 1
                    if not blk.get("file"):
                        warnings.append(f"{bctx}: code block missing 'file' citation")
                    if len(str(blk.get("code", "")).splitlines()) > 45:
                        warnings.append(f"{bctx}: code snippet exceeds 45 lines (keep concise)")
                elif btype == "quote":
                    evidence_count += 1
                    if not blk.get("text"):
                        errors.append(f"{bctx}: quote block missing 'text'")
                    if not blk.get("source") and not blk.get("location"):
                        warnings.append(f"{bctx}: quote block missing 'source' or 'location' provenance")
                elif btype == "diagram":
                    validate_diagram(blk.get("diagram"), f"{bctx}.diagram", chapter_map, chapter_section_ids, cid, errors, warnings)
        if ctype == "layer" and evidence_count == 0:
            warnings.append(f"{ctx}: layer chapter has no grounded 'code' or 'quote' evidence blocks")

    if overview_chapters and isinstance(overview_chapters[0].get("diagram"), dict):
        ov_layers = overview_chapters[0]["diagram"].get("layers") or []
        linked_ids = {l.get("chapterId") for l in ov_layers if isinstance(l, dict) and l.get("chapterId")}
        for lc in layer_chapters:
            if lc.get("id") not in linked_ids:
                warnings.append(f"Layer chapter {lc.get('id')!r} is not linked from overview layered-stack diagram")

    return errors, warnings


# ---------------------------------------------------------------------------
# Extraction & Feedback Formatting
# ---------------------------------------------------------------------------
def extract_script_json(html_text: str, script_ids: List[str]) -> Optional[Any]:
    for sid in script_ids:
        pattern = re.compile(
            rf'<script[^>]*\bid=["\']{re.escape(sid)}["\'][^>]*>(.*?)</script>',
            re.IGNORECASE | re.DOTALL,
        )
        m = pattern.search(html_text)
        if m:
            raw = m.group(1).strip()
            if raw:
                return json.loads(raw)
    return None


def load_book_and_state_from_file(src_path: Path) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]:
    raw_text = src_path.read_text(encoding="utf-8")
    if src_path.suffix.lower() == ".json" or raw_text.lstrip().startswith("{"):
        parsed = json.loads(raw_text)
        if "book" in parsed:
            return parsed["book"], parsed.get("userState")
        if "chapters" in parsed:
            return parsed, None
        if "annotations" in parsed:
            return None, parsed
        return None, None
    book = extract_script_json(raw_text, ["deepbook-source", "archbook-source"])
    user_state = extract_script_json(raw_text, ["deepbook-user-state", "archbook-user-state"])
    return book, user_state


def format_feedback_markdown(book: Dict[str, Any], user_state: Dict[str, Any]) -> str:
    anns = user_state.get("annotations") or []
    open_items = [a for a in anns if a.get("status", "open") == "open"]
    resolved_items = [a for a in anns if a.get("status") == "resolved"]
    src = book.get("source") or book.get("repo") or {}
    kind = src.get("kind", "repo" if "repo" in book else "corpus")

    lines = [
        f"# 用户反馈摘要：《{book.get('title', '')}》",
        "",
        f"- Book ID: `{book.get('bookId', '')}` | 当前版本: `v{book.get('version', 1)}` | 类型: `{kind}`",
        f"- 来源: `{src.get('name', '-')}` | 版本/分支: `{src.get('version') or src.get('branch') or '-'}` | 定位/Commit: `{src.get('ref') or src.get('commit') or '-'}`",
        f"- 待处理条目: **{len(open_items)}** 条（已处理历史条目: {len(resolved_items)} 条）",
        "",
    ]

    if not open_items:
        lines.append("当前没有状态为 `open` 的追问、改书建议或评论。")
        return "\n".join(lines) + "\n"

    kind_map = {"question": "追问", "revision": "改书建议", "comment": "评论"}
    grouped: Dict[str, List[Dict[str, Any]]] = {}
    chapter_titles: Dict[str, str] = {}
    for a in open_items:
        cid = a.get("chapterId") or "global"
        grouped.setdefault(cid, []).append(a)
        if a.get("chapterTitle"):
            chapter_titles[cid] = a["chapterTitle"]

    seq = 1
    for cid, items in grouped.items():
        lines.append(f"## {chapter_titles.get(cid, cid)} (`chapterId: {cid}`)")
        lines.append("")
        for it in items:
            k = kind_map.get(it.get("kind", "question"), it.get("kind", "question"))
            lines.append(
                f"{seq}. **[{k}][id: `{it.get('id')}`]** 定位：{it.get('targetLabel') or it.get('targetType')} "
                f"(`{it.get('targetType')}:{it.get('targetId')}`)"
            )
            if it.get("quote"):
                q_clean = re.sub(r"\s+", " ", str(it["quote"])).strip()
                lines.append(f"   > 摘录：{q_clean}")
            lines.append(f"   - 内容：{it.get('body', '').strip()}")
            seq += 1
        lines.append("")

    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Subcommand Handlers
# ---------------------------------------------------------------------------
def cmd_validate(args: argparse.Namespace) -> int:
    book = load_json(Path(args.book))
    errors, warnings = validate_book(book)
    for w in warnings:
        print(f"WARN  {w}")
    for e in errors:
        print(f"ERROR {e}", file=sys.stderr)
    if errors:
        print(f"\nValidation FAILED: {len(errors)} error(s), {len(warnings)} warning(s).", file=sys.stderr)
        return 1
    chapters = book.get("chapters") or []
    layer_cnt = sum(1 for c in chapters if isinstance(c, dict) and c.get("type") == "layer")
    print(f"OK    Valid book ({len(chapters)} chapters, {layer_cnt} layers, {len(warnings)} warning(s)).")
    return 0


def cmd_build(args: argparse.Namespace) -> int:
    book = load_json(Path(args.book))
    errors, warnings = validate_book(book)
    for w in warnings:
        print(f"WARN  {w}")
    if errors:
        for e in errors:
            print(f"ERROR {e}", file=sys.stderr)
        print(f"\nBuild aborted: {len(errors)} validation error(s).", file=sys.stderr)
        return 1

    user_state: Optional[Dict[str, Any]] = None
    if args.state:
        raw_st = load_json(Path(args.state))
        user_state = raw_st["userState"] if isinstance(raw_st, dict) and "userState" in raw_st else raw_st

    out_html = render_html(book, user_state)
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(out_html, encoding="utf-8")

    size_kb = out_path.stat().st_size / 1024
    chapters = book.get("chapters") or []
    layer_cnt = sum(1 for c in chapters if isinstance(c, dict) and c.get("type") == "layer")
    ann_cnt = len((user_state or {}).get("annotations") or [])
    print(f"BUILT {out_path.resolve()}")
    print(
        f"      book v{book.get('version', 1)} | runtime v{get_runtime_version()} | "
        f"{len(chapters)} chapters ({layer_cnt} layers) | {ann_cnt} embedded annotations | {size_kb:.1f} KB"
    )
    return 0


def cmd_extract(args: argparse.Namespace) -> int:
    src_path = Path(args.input)
    book, user_state = load_book_and_state_from_file(src_path)
    if book is None and user_state is None:
        print(f"ERROR: Could not find deepbook/archbook data in {src_path}", file=sys.stderr)
        return 1

    if user_state is None and book is not None:
        user_state = {
            "schemaVersion": 1,
            "bookId": book.get("bookId", "default"),
            "updatedAt": None,
            "annotations": [],
            "deletedIds": [],
            "readChapters": [],
            "prefs": {"theme": "light", "fontSize": 15, "drawerWidth": 392},
        }

    if args.book_out and book is not None:
        write_json(Path(args.book_out), book)
        print(f"BOOK     -> {Path(args.book_out).resolve()}")
    if args.state_out and user_state is not None:
        write_json(Path(args.state_out), user_state)
        print(f"STATE    -> {Path(args.state_out).resolve()}")
    if args.feedback_out and book is not None and user_state is not None:
        fb = format_feedback_markdown(book, user_state)
        fb_path = Path(args.feedback_out)
        fb_path.parent.mkdir(parents=True, exist_ok=True)
        fb_path.write_text(fb, encoding="utf-8")
        print(f"FEEDBACK -> {fb_path.resolve()}")

    anns = (user_state or {}).get("annotations") or []
    open_cnt = sum(1 for a in anns if a.get("status", "open") == "open")
    print(f"SUMMARY  bookId={(book or user_state or {}).get('bookId')} | version={(book or {}).get('version', '-')} | annotations={len(anns)} ({open_cnt} open)")
    return 0


def cmd_upgrade(args: argparse.Namespace) -> int:
    inputs = [Path(p) for p in args.inputs]
    if len(inputs) > 1 and args.output:
        print("ERROR: Cannot use -o/--output with multiple input files; use --in-place instead.", file=sys.stderr)
        return 1
    if not args.output and not args.in_place:
        print("ERROR: Specify either -o <output.html> or --in-place.", file=sys.stderr)
        return 1

    runtime_ver = get_runtime_version()
    for src_path in inputs:
        book, user_state = load_book_and_state_from_file(src_path)
        if book is None:
            print(f"ERROR: No embedded book data found in {src_path}", file=sys.stderr)
            return 1
        out_html = render_html(book, user_state)
        dst_path = src_path if args.in_place else Path(args.output)
        dst_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = dst_path.with_suffix(dst_path.suffix + ".tmp")
        tmp_path.write_text(out_html, encoding="utf-8")
        tmp_path.replace(dst_path)
        ann_cnt = len((user_state or {}).get("annotations") or [])
        print(f"UPGRADED {dst_path.resolve()} -> runtime v{runtime_ver} (preserved book v{book.get('version', 1)}, {ann_cnt} annotations)")
    return 0


def cmd_resolve_state(args: argparse.Namespace) -> int:
    state_path = Path(args.state)
    state = load_json(state_path)
    if "userState" in state:
        state = state["userState"]
    replies = load_json(Path(args.replies))
    if not isinstance(replies, list):
        print("ERROR: replies.json must be a JSON array of {id, status?, aiReply}", file=sys.stderr)
        return 1

    reply_map = {str(r["id"]): r for r in replies if isinstance(r, dict) and r.get("id")}
    ts = now_iso()
    matched = 0
    for ann in state.get("annotations") or []:
        aid = str(ann.get("id", ""))
        if aid in reply_map:
            rep = reply_map[aid]
            ann["status"] = rep.get("status", "resolved")
            if "aiReply" in rep:
                ann["aiReply"] = rep["aiReply"]
            if args.version is not None:
                ann["resolvedInVersion"] = args.version
            ann["updatedAt"] = ts
            matched += 1

    state["updatedAt"] = ts
    out_path = Path(args.output or args.state)
    write_json(out_path, state)
    print(f"UPDATED  {out_path.resolve()} ({matched}/{len(reply_map)} annotation(s) resolved at v{args.version})")
    return 0


def cmd_export_md(args: argparse.Namespace) -> int:
    book = load_json(Path(args.book))
    src = book.get("source") or book.get("repo") or {}
    out: List[str] = [f"# {book.get('title', 'DeepBook')}"]
    if book.get("subtitle"):
        out.append(f"\n> {book['subtitle']}")
    out.append(
        f"\n- 来源：`{src.get('name', '-')}` | 版本/分支：`{src.get('version') or src.get('branch') or '-'}` | "
        f"定位：`{src.get('ref') or src.get('commit') or '-'}` | 书版本：`v{book.get('version', 1)}`"
    )

    mm = book.get("mentalModel") or {}
    if mm.get("oneLiner"):
        out.append("\n## 全局心智模型\n")
        out.append(mm["oneLiner"])
        if mm.get("analogy"):
            out.append(f"\n**类比**：{mm['analogy']}")
        if mm.get("invariants"):
            out.append("\n**核心原则/不变量**：")
            for inv in mm["invariants"]:
                out.append(f"- {inv}")

    for ch in book.get("chapters") or []:
        badge = f"{ch['badge']} · " if ch.get("badge") else ""
        out.append(f"\n---\n\n## {badge}{ch.get('title', '')}")
        if ch.get("subtitle"):
            out.append(f"\n{ch['subtitle']}")
        cmm = ch.get("mentalModel") or {}
        if cmm.get("oneLiner"):
            out.append(f"\n> **30 秒定位**：{cmm['oneLiner']}")
            if cmm.get("memoryHook"):
                out.append(f"> **记忆钩子**：{cmm['memoryHook']}")

        diag = ch.get("diagram")
        if isinstance(diag, dict):
            kind = diag.get("kind")
            if kind == "layered-stack":
                out.append("\n```mermaid\nflowchart TB")
                for layer in diag.get("layers") or []:
                    out.append(f'  subgraph {layer["id"]}["{layer.get("badge", "")} {layer.get("name", "")}"]')
                    for n in layer.get("nodes") or []:
                        out.append(f'    {n["id"]}["{n.get("label", "")}"]')
                    out.append("  end")
                for fl in diag.get("flows") or []:
                    lbl = f' -->|"{fl["label"]}"| ' if fl.get("label") else " --> "
                    out.append(f"  {fl['from']}{lbl}{fl['to']}")
                out.append("```")
            elif kind == "layer-arch":
                out.append("\n```mermaid\nflowchart LR")
                for col in diag.get("columns") or []:
                    out.append(f'  subgraph {col["id"]}["{col.get("title", "")}"]')
                    for n in col.get("nodes") or []:
                        out.append(f'    {n["id"]}["{n.get("label", "")}"]')
                    out.append("  end")
                for ed in diag.get("edges") or []:
                    lbl = f' -->|"{ed["label"]}"| ' if ed.get("label") else " --> "
                    out.append(f"  {ed['from']}{lbl}{ed['to']}")
                out.append("```")

        for sec in ch.get("sections") or []:
            out.append(f"\n### {sec.get('title', '')}")
            for blk in sec.get("blocks") or []:
                bt = blk.get("type")
                if bt == "markdown":
                    out.append(f"\n{blk.get('content', '')}")
                elif bt == "callout":
                    out.append(f"\n> **{blk.get('title', '')}**：{blk.get('content', '')}")
                elif bt == "code":
                    loc = f"{blk.get('file', '')}:{blk.get('lines', '')}".strip(":")
                    out.append(f"\n`{loc}`\n```{blk.get('lang', '')}\n{blk.get('code', '')}\n```")
                elif bt == "quote":
                    loc = " · ".join(x for x in [blk.get("source"), blk.get("location")] if x)
                    quoted = "\n> ".join(str(blk.get("text", "")).splitlines())
                    out.append(f"\n> **出处：{loc}**\n> {quoted}")
                elif bt == "table":
                    headers = blk.get("headers") or []
                    out.append("\n| " + " | ".join(headers) + " |")
                    out.append("| " + " | ".join("---" for _ in headers) + " |")
                    for row in blk.get("rows") or []:
                        out.append("| " + " | ".join(str(c) for c in row) + " |")
                elif bt == "kv":
                    for it in blk.get("items") or []:
                        out.append(f"- **{it.get('key', '')}**：{it.get('value', '')}")

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"EXPORTED {out_path.resolve()}")
    return 0


def cmd_dev(args: argparse.Namespace) -> int:
    src_path = Path(args.input).resolve()
    state_path = Path(args.state).resolve() if args.state else None

    class DevHandler(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if self.path.split("?")[0] in ("/", "/index.html"):
                try:
                    book, embedded_state = load_book_and_state_from_file(src_path)
                    if book is None:
                        raise ValueError("No valid book source found")
                    st = embedded_state
                    if state_path and state_path.exists():
                        raw_st = load_json(state_path)
                        st = raw_st["userState"] if isinstance(raw_st, dict) and "userState" in raw_st else raw_st
                    payload = render_html(book, st).encode("utf-8")
                    self.send_response(200)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("Connection", "close")
                    self.send_header("Content-Length", str(len(payload)))
                    self.end_headers()
                    self.wfile.write(payload)
                except Exception as exc:
                    err_body = f"<pre>DeepBook Dev Error:\n{html_mod.escape(str(exc))}</pre>".encode("utf-8")
                    self.send_response(500)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.end_headers()
                    self.wfile.write(err_body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, fmt: str, *msg_args: Any) -> None:
            print(f"[dev] {self.address_string()} - {fmt % msg_args}", flush=True)

    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("localhost", args.port), DevHandler) as httpd:
        print(f"DeepBook live dev server -> http://localhost:{args.port}/", flush=True)
        print(f"Watching source: {src_path} + {READER_DIR} (refresh browser after editing CSS/JS)", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped dev server.")
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="DeepBook Kit — Standalone GitBook Builder & Upgrader CLI")
    p.add_argument("--version", action="version", version=f"deepbook-kit {get_runtime_version()}")
    sub = p.add_subparsers(dest="command", required=True)

    pv = sub.add_parser("validate", help="Validate book.json schema, references, and cognitive budget")
    pv.add_argument("book", help="Path to book.json")
    pv.set_defaults(func=cmd_validate)

    pb = sub.add_parser("build", help="Compile book.json into a single offline interactive HTML book")
    pb.add_argument("book", help="Path to book.json")
    pb.add_argument("-o", "--output", required=True, help="Output HTML file path")
    pb.add_argument("--state", help="Optional user-state.json (or exported bundle JSON) to embed")
    pb.set_defaults(func=cmd_build)

    pe = sub.add_parser("extract", help="Extract book.json, user-state.json, and open feedback from HTML or JSON")
    pe.add_argument("input", help="Path to .html book or exported .json bundle")
    pe.add_argument("--book-out", help="Output path for extracted book.json")
    pe.add_argument("--state-out", help="Output path for extracted user-state.json")
    pe.add_argument("--feedback-out", help="Output path for Markdown summary of open annotations")
    pe.set_defaults(func=cmd_extract)

    pu = sub.add_parser("upgrade", help="Upgrade existing HTML book(s) to the latest Reader UI while preserving data & comments")
    pu.add_argument("inputs", nargs="+", help="One or more existing .html book files")
    pu.add_argument("-o", "--output", help="Output HTML path (single-file mode)")
    pu.add_argument("--in-place", action="store_true", help="Overwrite input HTML file(s) atomically")
    pu.set_defaults(func=cmd_upgrade)

    pr = sub.add_parser("resolve-state", help="Mark annotations resolved and write AI replies into user-state.json")
    pr.add_argument("state", help="Path to user-state.json")
    pr.add_argument("--replies", required=True, help="Path to replies.json array")
    pr.add_argument("--version", type=int, required=True, help="New book version number")
    pr.add_argument("-o", "--output", help="Output path (defaults to overwriting state file)")
    pr.set_defaults(func=cmd_resolve_state)

    pm = sub.add_parser("export-md", help="Export book.json as clean Markdown + Mermaid")
    pm.add_argument("book", help="Path to book.json")
    pm.add_argument("-o", "--output", required=True, help="Output .md file path")
    pm.set_defaults(func=cmd_export_md)

    pd = sub.add_parser("dev", help="Live-rebuilding HTTP dev server for iterating on reader/ CSS & JS")
    pd.add_argument("input", help="Path to book.json or existing .html book")
    pd.add_argument("--state", help="Optional user-state.json")
    pd.add_argument("--port", type=int, default=8765, help="Local port (default: 8765)")
    pd.set_defaults(func=cmd_dev)

    return p


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
