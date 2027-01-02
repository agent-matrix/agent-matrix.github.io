import json
import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
PAGE = (DOCS / "first-call.html").read_text()
HOME = (DOCS / "index.html").read_text()


class Walkthrough(unittest.TestCase):
    def test_links_and_focus(self):
        workflow = HOME.split('<section id="workflow"', 1)[1].split("</section>", 1)[0]
        self.assertIn('href="first-call.html"', workflow)
        links = re.findall(r'href="([^"]+)"', PAGE)
        self.assertEqual(links[0], "index.html#workflow")
        self.assertIn("#troubleshooting", links)
        self.assertIn('id="troubleshooting"', PAGE)
        self.assertEqual(len(links), 6)
        for link in (links[1], links[2], links[3], links[5]):
            self.assertRegex(link, r"^https://github\.com/(agent-matrix/matrix-(cli|python-sdk)|ruslanmv/hello-mcp)/(tree|blob)/[a-f0-9]{40}(/docs/[-a-z]+\.md)?$")
        self.assertNotRegex(PAGE, r'tabindex="[0-9]|<iframe|<script src|fetch\(|localStorage|https?://(?!github\.com)')
        self.assertEqual(PAGE.count("<button hidden"), 2)
        self.assertIn(":focus-visible", PAGE)

    def test_no_live_claim(self):
        self.assertIn("Public result · Unavailable", PAGE)
        self.assertIn("Illustrative output only", PAGE)
        self.assertIn("publication_eligible = false", PAGE)
        self.assertIn("hello-mcp@0.1.0", PAGE)
        self.assertNotRegex(PAGE, r"\b20\d\d-\d\d-\d\d\b|\bverified on\b")
        self.assertEqual(PAGE.count("matrix first-call --checkout"), 2)
        self.assertEqual(PAGE.count("--yes --probe --json"), 1)

    @unittest.skipUnless(os.getenv("MATRIX_HELLO_ROOT"), "requires paired review builds")
    def test_exact_cli_in_clean_home(self):
        with tempfile.TemporaryDirectory() as home:
            env = {**os.environ, "HOME": home, "XDG_CONFIG_HOME": home, "TMPDIR": home}
            checkout = env["MATRIX_HELLO_ROOT"]
            start = ["matrix", "first-call", "--checkout", checkout]
            preview = subprocess.run(start, input="n\n", capture_output=True, text=True, env=env, timeout=20)
            self.assertEqual(preview.returncode, 2)
            self.assertIn("untested", preview.stdout)
            proof = json.loads(subprocess.check_output(
                [*start, "--yes", "--probe", "--json"], env=env, text=True, timeout=35,
            ))
            self.assertIn(proof["revision"], PAGE)
            for field, expected in {
                "install": "installed", "probe": "passed", "calls": 1,
                "uninstall": "removed", "publication_eligible": False, "evidence": "untested",
            }.items():
                self.assertEqual(proof[field], expected)
            self.assertFalse(list(Path(home).glob("matrix-first-call-*")))
            self.assertFalse((Path(home) / ".matrix/aliases.json").exists())
