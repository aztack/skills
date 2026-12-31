"""Run with python3 -m unittest discover -s evals/learning from the repository root."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "skills/learning/knowledge-ledger/scripts/ledger.py"


class LedgerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.env = {**os.environ, "KNOWLEDGE_LEDGER_HOME": str(self.root)}
        self.item = dict(id="sample-1", date="2030-01-01", task="独立预测总分",
                         kind="application", hint="cue", evidence="提示后比较权重",
                         result="pass", next_review="2030-01-08", gap="易忽略样本占比")

    def call(self, *args, event=None, ok=True):
        cmd = [sys.executable, str(SCRIPT), *args]
        result = subprocess.run(cmd, env=self.env, input=json.dumps(event), text=True,
                                capture_output=True, check=False)
        self.assertEqual(result.returncode == 0, ok, result.stderr or result.stdout)
        return result.stdout.strip()

    def test_no_write_on_read(self):
        self.assertEqual(json.loads(self.call("show", "mix"))["events"], [])
        self.assertEqual(json.loads(self.call("due")), [])
        self.assertEqual(list(self.root.iterdir()), [])

    def test_idempotent_retry_and_conflict(self):
        self.assertEqual(self.call("add", "mix", event=self.item), "saved locally")
        self.assertEqual(self.call("add", "mix", event=self.item), "unchanged")
        self.call("add", "mix", event=dict(self.item, result="fail"), ok=False)
        self.assertEqual(json.loads(self.call("show", "mix"))["events"], [self.item])

    def test_grade_and_shape(self):
        for patch in [dict(hint="demo"), dict(kind="self-report"), dict(evidence="  "),
                      dict(task="x"*241), dict(date="2030-02-30"), dict(id="../escape"),
                      dict(related=["x", "x"]), dict(extra=None), dict(supersedes="missing")]:
            with self.subTest(patch=patch):
                self.call("add", "mix", event=dict(self.item, **patch), ok=False)
        self.call("add", "../mix", event=self.item, ok=False)
        self.call("add", "mix", event=dict(self.item, kind="self-report", result="unassessed"))

    def test_due_and_correction(self):
        self.call("add", "mix", event=self.item)
        self.assertEqual(json.loads(self.call("due", "--on", "2030-01-07")), [])
        self.assertEqual(json.loads(self.call("due", "--on", "2030-01-08")),
                         [dict(topic="mix", next_review="2030-01-08")])
        correction = dict(self.item, supersedes=self.item["id"], id="sample-2", next_review=None)
        self.call("add", "mix", event=correction)
        self.assertEqual(json.loads(self.call("show", "mix"))["events"], [correction])
        self.assertEqual(len(json.loads(self.call("show", "mix", "--history"))["events"]), 2)
        self.assertEqual(json.loads(self.call("due", "--on", "2030-01-09")), [])

    def test_corrupt_and_public_destination(self):
        directory = Path(self.call("path"))
        directory.mkdir(parents=True)
        file = directory / "mix.json"
        file.write_text("{", encoding="utf-8")
        self.call("add", "mix", event=self.item, ok=False)
        self.assertEqual(file.read_text(encoding="utf-8"), "{")
        (self.root / ".claude-plugin").mkdir()
        (self.root / ".claude-plugin/marketplace.json").write_text("{}", encoding="utf-8")
        self.call("add", "other", event=self.item, ok=False)
