"""Every place that names a BIM sign must agree on what the sign means."""

import json
import re
import unittest
from pathlib import Path

from config.roboflow import BIM_SIGNS
from services.translation_service import GLOSS

ROOT = Path(__file__).resolve().parents[1]
VOCAB_JS = ROOT / "web" / "data" / "bim-vocabulary.js"
LANGS_JS = ROOT / "web" / "languages.js"
APP_JS = ROOT / "web" / "2sign.js"
TEMPLATE_META = ROOT / "models" / "bim_templates.json"

SIGN_ID_OVERRIDES = {"I_BIM": "i", "YOU_BIM": "you"}


def gloss_key(sign_id):
    return SIGN_ID_OVERRIDES.get(sign_id, sign_id.lower())


def load_vocabulary():
    text = VOCAB_JS.read_text(encoding="utf-8")
    pattern = re.compile(r"\{ id: '([A-Z_]+)', src: '[^']+', label: '([^']*)', ms: '([^']*)'")
    signs = {}
    for sign_id, label, ms in pattern.findall(text):
        if sign_id.startswith("LETTER_"):
            continue
        signs[sign_id] = {"label": label, "ms": ms}
    return signs


def load_app_glossary():
    text = APP_JS.read_text(encoding="utf-8")
    match = re.search(r"var BIM_OUTPUT = (\{.*\});", text)
    return json.loads(match.group(1))


def load_language_pack():
    text = LANGS_JS.read_text(encoding="utf-8")
    rows = {}
    for key, body in re.findall(r"^\s{8}([A-Z_]+): \{ (en: .*?) \},?$", text, re.M):
        if key == "":
            continue
        row = dict(re.findall(r"(\w+): '((?:[^'\\]|\\.)*)'", body))
        rows[key] = row
    return rows


class GlossaryConsistency(unittest.TestCase):
    def test_app_glossary_matches_server_glossary(self):
        self.assertEqual(load_app_glossary(), GLOSS)

    def test_roboflow_labels_match_server_glossary(self):
        for key, label in BIM_SIGNS.items():
            self.assertIn(key, GLOSS, "{0} missing from translation_service.GLOSS".format(key))
            self.assertEqual(label, GLOSS[key]["en"], key)

    def test_vocabulary_matches_server_glossary(self):
        for sign_id, sign in load_vocabulary().items():
            key = gloss_key(sign_id)
            self.assertIn(key, GLOSS, "{0} has no server glossary entry".format(sign_id))
            row = GLOSS[key]
            self.assertEqual(sign["label"].lower(), row["en"].lower(), sign_id)
            self.assertEqual(sign["ms"].lower(), row["ms"].lower(), sign_id)

    def test_template_labels_match_vocabulary(self):
        meta = json.loads(TEMPLATE_META.read_text(encoding="utf-8"))
        vocabulary = load_vocabulary()
        for sign_id in meta["ids"]:
            self.assertIn(sign_id, vocabulary, sign_id)
            self.assertEqual(meta["labels"][sign_id], vocabulary[sign_id]["label"], sign_id)

    def test_language_pack_agrees_with_server_glossary(self):
        pack = load_language_pack()
        self.assertTrue(pack, "could not parse web/languages.js")
        for key, row in pack.items():
            gloss = GLOSS.get(gloss_key(key))
            if not gloss:
                continue
            for lang in ("en", "ms", "zh", "ta"):
                if lang in row and lang in gloss:
                    with self.subTest(sign=key, lang=lang):
                        self.assertEqual(row[lang].lower(), gloss[lang].lower())


if __name__ == "__main__":
    unittest.main()
