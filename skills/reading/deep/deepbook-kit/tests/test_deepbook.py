#!/usr/bin/env python3
"""Automated unit & round-trip tests for deepbook-kit."""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

KIT_DIR = Path(__file__).resolve().parent.parent
CLI = KIT_DIR / "cli" / "deepbook.py"
EXAMPLES = KIT_DIR / "examples"


def run_cli(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(CLI), *args],
        capture_output=True,
        text=True,
        check=False,
    )


class DeepBookKitTests(unittest.TestCase):
    def test_validate_repo_and_ebook_examples(self) -> None:
        for name in ("sample-repo-book.json", "sample-ebook-book.json"):
            res = run_cli("validate", str(EXAMPLES / name))
            self.assertEqual(res.returncode, 0, f"{name} failed:\n{res.stdout}\n{res.stderr}")
            self.assertIn("OK", res.stdout)

    def test_validate_rejects_layer_without_diagram(self) -> None:
        book = json.loads((EXAMPLES / "sample-ebook-book.json").read_text(encoding="utf-8"))
        for ch in book["chapters"]:
            if ch["type"] == "layer":
                del ch["diagram"]
                break
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "bad.json"
            p.write_text(json.dumps(book, ensure_ascii=False), encoding="utf-8")
            res = run_cli("validate", str(p))
            self.assertNotEqual(res.returncode, 0)
            self.assertIn("MUST open with a 'diagram'", res.stderr)

    def test_build_extract_resolve_and_upgrade_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            state_v1 = {
                "schemaVersion": 1,
                "bookId": "sample-ebook-distributed-data",
                "updatedAt": "2026-12-09T22:50:00+08:00",
                "annotations": [
                    {
                        "id": "ann-eb-1",
                        "kind": "question",
                        "status": "open",
                        "chapterId": "ch-storage",
                        "chapterTitle": "L1 · 单机存储与索引层",
                        "targetType": "node",
                        "targetId": "n-sstable",
                        "targetLabel": "节点：SSTable 与后台压缩",
                        "quote": "配合布隆过滤器 </script> 边界测试",
                        "body": "Leveled Compaction 和 Size-Tiered Compaction 区别是什么？",
                        "createdAt": "2026-12-09T22:49:00+08:00",
                        "updatedAt": "2026-12-09T22:49:00+08:00",
                        "aiReply": None,
                        "resolvedInVersion": None,
                    }
                ],
                "deletedIds": [],
                "readChapters": ["ch-overview"],
                "prefs": {"theme": "dark", "fontSize": 16, "drawerWidth": 420},
            }
            st_path = td_path / "state.json"
            st_path.write_text(json.dumps(state_v1, ensure_ascii=False), encoding="utf-8")

            html_v1 = td_path / "ebook-v1.html"
            res = run_cli("build", str(EXAMPLES / "sample-ebook-book.json"), "--state", str(st_path), "-o", str(html_v1))
            self.assertEqual(res.returncode, 0, res.stderr)

            raw_html = html_v1.read_text(encoding="utf-8")
            # Ensure literal </script> inside annotation quote is safely escaped!
            self.assertNotIn("布隆过滤器 </script>", raw_html)
            self.assertIn("deepbook-runtime", raw_html)

            # Extract book + state + feedback
            ex_book = td_path / "ex-book.json"
            ex_state = td_path / "ex-state.json"
            ex_fb = td_path / "ex-fb.md"
            res = run_cli(
                "extract", str(html_v1),
                "--book-out", str(ex_book),
                "--state-out", str(ex_state),
                "--feedback-out", str(ex_fb),
            )
            self.assertEqual(res.returncode, 0, res.stderr)
            extracted_state = json.loads(ex_state.read_text(encoding="utf-8"))
            self.assertEqual(extracted_state["annotations"][0]["quote"], "配合布隆过滤器 </script> 边界测试")
            self.assertIn("Leveled Compaction", ex_fb.read_text(encoding="utf-8"))

            # Resolve with AI reply
            replies = [
                {
                    "id": "ann-eb-1",
                    "status": "resolved",
                    "aiReply": "Size-Tiered 合并相近大小段（写放大低但空间放大高）；Leveled 按键范围分层归并（读快、空间省，写放大略高）。",
                }
            ]
            rep_path = td_path / "replies.json"
            rep_path.write_text(json.dumps(replies, ensure_ascii=False), encoding="utf-8")
            res = run_cli("resolve-state", str(ex_state), "--replies", str(rep_path), "--version", "2")
            self.assertEqual(res.returncode, 0, res.stderr)

            html_v2 = td_path / "ebook-v2.html"
            res = run_cli("build", str(ex_book), "--state", str(ex_state), "-o", str(html_v2))
            self.assertEqual(res.returncode, 0, res.stderr)

            # Test UPGRADE command preserves book + resolved AI replies!
            html_upgraded = td_path / "ebook-upgraded.html"
            res = run_cli("upgrade", str(html_v2), "-o", str(html_upgraded))
            self.assertEqual(res.returncode, 0, res.stderr)
            self.assertIn("UPGRADED", res.stdout)

            up_state = td_path / "up-state.json"
            res = run_cli("extract", str(html_upgraded), "--state-out", str(up_state))
            self.assertEqual(res.returncode, 0, res.stderr)
            final_st = json.loads(up_state.read_text(encoding="utf-8"))
            self.assertEqual(final_st["annotations"][0]["status"], "resolved")
            self.assertEqual(final_st["annotations"][0]["resolvedInVersion"], 2)
            self.assertIn("Size-Tiered", final_st["annotations"][0]["aiReply"])

    def test_upgrade_legacy_archbook_html(self) -> None:
        """Verify upgrade seamlessly migrates older #archbook-source HTML files."""
        book = json.loads((EXAMPLES / "sample-repo-book.json").read_text(encoding="utf-8"))
        legacy_html = (
            '<!DOCTYPE html><html><body>'
            f'<script type="application/json" id="archbook-source">{json.dumps(book, ensure_ascii=False)}</script>'
            '<script type="application/json" id="archbook-user-state">{"schemaVersion":1,"bookId":"sample-taskrunner-main","annotations":[{"id":"old-1","kind":"comment","status":"open","chapterId":"ch-entry","body":"legacy note"}]}</script>'
            '</body></html>'
        )
        with tempfile.TemporaryDirectory() as td:
            old_p = Path(td) / "legacy.html"
            new_p = Path(td) / "migrated.html"
            old_p.write_text(legacy_html, encoding="utf-8")
            res = run_cli("upgrade", str(old_p), "-o", str(new_p))
            self.assertEqual(res.returncode, 0, res.stderr)
            migrated_text = new_p.read_text(encoding="utf-8")
            self.assertIn('id="deepbook-source"', migrated_text)
            self.assertIn("legacy note", migrated_text)

    def test_export_markdown_includes_quotes_and_mermaid(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            md_out = Path(td) / "ebook.md"
            res = run_cli("export-md", str(EXAMPLES / "sample-ebook-book.json"), "-o", str(md_out))
            self.assertEqual(res.returncode, 0, res.stderr)
            txt = md_out.read_text(encoding="utf-8")
            self.assertIn("```mermaid", txt)
            self.assertIn("出处：", txt)

    def test_reader_avoids_smooth_scroll_reset_on_rerender(self) -> None:
        """Ensure .db-reader does not force smooth scroll on programmatic scrollTop restore
        and diagram interactions re-render in place without resetting page scroll."""
        with tempfile.TemporaryDirectory() as td:
            html_out = Path(td) / "book.html"
            res = run_cli("build", str(EXAMPLES / "sample-ebook-book.json"), "-o", str(html_out))
            self.assertEqual(res.returncode, 0, res.stderr)
            content = html_out.read_text(encoding="utf-8")
            self.assertNotIn("scroll-behavior: smooth", content)
            self.assertIn("function rerenderDiagramInPlace(", content)


if __name__ == "__main__":
    unittest.main()
