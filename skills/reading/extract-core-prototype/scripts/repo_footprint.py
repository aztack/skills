#!/usr/bin/env python3
"""Measure module line counts, largest files, and git churn hotspots for a repository."""
import argparse
import json
import os
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

SKIP_DIRS = {
    ".git",
    "node_modules",
    "dist",
    "build",
    "out",
    "target",
    "vendor",
    "__pycache__",
    ".venv",
    "venv",
    ".next",
    ".turbo",
    "coverage",
}

BINARY_EXTENSIONS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".svg", ".pdf",
    ".zip", ".tar", ".gz", ".bz2", ".xz", ".7z", ".wasm", ".sqlite",
    ".db", ".bin", ".exe", ".dll", ".so", ".dylib", ".ttf", ".woff", ".woff2",
    ".mp4", ".mov", ".mp3", ".wav", ".lock",
}


def count_lines(file_path: Path) -> int | None:
    if file_path.suffix.lower() in BINARY_EXTENSIONS:
        return None
    try:
        raw = file_path.read_bytes()
    except OSError:
        return None
    if b"\x00" in raw[:4096]:
        return None
    return raw.count(b"\n") + (0 if not raw or raw.endswith(b"\n") else 1)


def group_key(rel_path: Path, depth: int) -> str:
    parts = rel_path.parts
    if len(parts) <= 1:
        return "(root)"
    prefix = parts[:-1][:depth]
    return "/".join(prefix)


def git_churn(repo_root: Path, src_prefix: str | None, limit: int, depth: int) -> dict:
    git_dir = repo_root / ".git"
    if not git_dir.exists():
        return {"available": False}
    try:
        total_commits = int(
            subprocess.check_output(
                ["git", "-C", str(repo_root), "rev-list", "--count", "HEAD"],
                text=True,
                stderr=subprocess.DEVNULL,
            ).strip()
        )
        is_shallow = (
            subprocess.check_output(
                ["git", "-C", str(repo_root), "rev-parse", "--is-shallow-repository"],
                text=True,
                stderr=subprocess.DEVNULL,
            ).strip()
            == "true"
        )
        log_cmd = [
            "git", "-C", str(repo_root), "log", f"-n{limit}",
            "--name-only", "--pretty=format:",
        ]
        if src_prefix:
            log_cmd.extend(["--", src_prefix])
        changed = subprocess.check_output(log_cmd, text=True, stderr=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError, ValueError):
        return {"available": False}

    dir_hits: Counter[str] = Counter()
    file_hits: Counter[str] = Counter()
    for raw_line in changed.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        file_hits[line] += 1
        rel = Path(line)
        if src_prefix:
            try:
                rel = rel.relative_to(src_prefix)
            except ValueError:
                pass
        dir_hits[group_key(rel, depth)] += 1

    return {
        "available": True,
        "commit_count_visible": total_commits,
        "is_shallow": is_shallow,
        "sampled_commits": min(limit, total_commits),
        "hot_groups": [{"group": name, "touches": hits} for name, hits in dir_hits.most_common(12)],
        "hot_files": [{"file": name, "touches": hits} for name, hits in file_hits.most_common(12)],
    }


def scan_repo(repo_root: Path, src_subdir: str | None, depth: int, top_n: int, git_limit: int) -> dict:
    scan_root = (repo_root / src_subdir).resolve() if src_subdir else repo_root.resolve()
    if not scan_root.is_dir():
        raise SystemExit(f"Directory not found: {scan_root}")

    grouped: dict[str, list[tuple[int, str]]] = defaultdict(list)
    all_files: list[tuple[int, str]] = []

    for dirpath, dirnames, filenames in os.walk(scan_root):
        dirnames[:] = sorted(name for name in dirnames if name not in SKIP_DIRS)
        current_dir = Path(dirpath)
        for filename in sorted(filenames):
            full_path = current_dir / filename
            if full_path.is_symlink():
                continue
            lines = count_lines(full_path)
            if lines is None:
                continue
            rel_to_scan = full_path.relative_to(scan_root)
            rel_to_repo = full_path.relative_to(repo_root.resolve()).as_posix()
            grouped[group_key(rel_to_scan, depth)].append((lines, rel_to_repo))
            all_files.append((lines, rel_to_repo))

    total_lines = sum(lines for lines, _ in all_files)
    total_files = len(all_files)
    modules = []
    for name, entries in grouped.items():
        entries.sort(reverse=True)
        mod_lines = sum(lines for lines, _ in entries)
        pct = round((mod_lines / total_lines) * 100, 1) if total_lines else 0.0
        modules.append({
            "group": name,
            "files": len(entries),
            "lines": mod_lines,
            "percent": pct,
            "top_files": [{"path": path, "lines": lines} for lines, path in entries[:4]],
        })
    modules.sort(key=lambda item: (-item["lines"], item["group"]))
    all_files.sort(reverse=True)

    return {
        "repo_root": str(repo_root.resolve()),
        "scan_root": str(scan_root),
        "total_files": total_files,
        "total_lines": total_lines,
        "modules": modules,
        "largest_files": [{"path": path, "lines": lines} for lines, path in all_files[:top_n]],
        "git": git_churn(repo_root.resolve(), src_subdir, git_limit, depth),
    }


def print_report(report: dict) -> None:
    print(f"Scan Root  : {report['scan_root']}")
    print(f"Total      : {report['total_files']} files, {report['total_lines']} lines\n")
    print("=== Modules by Line Count ===")
    for mod in report["modules"][:25]:
        top = ", ".join(f"{Path(item['path']).name}({item['lines']})" for item in mod["top_files"])
        print(f"  {mod['group']:28s} {mod['files']:4d} files  {mod['lines']:7d} lines ({mod['percent']:4.1f}%) | {top}")

    print("\n=== Largest Source Files ===")
    for item in report["largest_files"]:
        print(f"  {item['lines']:7d}  {item['path']}")

    git_info = report["git"]
    if git_info.get("available"):
        shallow_note = " (SHALLOW CLONE: use temp bare blobless clone for full archaeology)" if git_info["is_shallow"] else ""
        print(f"\n=== Git History ({git_info['commit_count_visible']} visible commits{shallow_note}) ===")
        if git_info["hot_groups"]:
            print("  Hot groups (sampled " + str(git_info["sampled_commits"]) + " commits):")
            for item in git_info["hot_groups"][:8]:
                print(f"    {item['group']:28s} {item['touches']:4d} file touches")


def main() -> int:
    parser = argparse.ArgumentParser(description="Analyze repository line distribution and git churn.")
    parser.add_argument("repo", type=Path, help="Path to repository root")
    parser.add_argument("--src", dest="src_subdir", default=None, help="Optional subdirectory to scope scan")
    parser.add_argument("--depth", type=int, default=2, help="Directory grouping depth (default: 2)")
    parser.add_argument("--top", type=int, default=15, help="Number of largest files to list (default: 15)")
    parser.add_argument("--git-limit", type=int, default=100, help="Recent commits to sample for churn (default: 100)")
    parser.add_argument("--json", action="store_true", help="Emit JSON output")
    args = parser.parse_args()

    report = scan_repo(args.repo, args.src_subdir, max(1, args.depth), max(1, args.top), max(1, args.git_limit))
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print_report(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
