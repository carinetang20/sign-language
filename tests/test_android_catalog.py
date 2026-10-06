import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_sync_module():
    spec = importlib.util.spec_from_file_location(
        "sync_glossary", ROOT / "scripts" / "sync_glossary.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class AndroidCatalogTest(unittest.TestCase):
    def test_catalog_matches_generator_output(self):
        sync = load_sync_module()
        original = sync.CATALOG_KT.read_text(encoding="utf-8")
        try:
            sync.sync_android_catalog()
            regenerated = sync.CATALOG_KT.read_text(encoding="utf-8")
        finally:
            sync.CATALOG_KT.write_text(original, encoding="utf-8")
        self.assertEqual(
            original, regenerated, "Run scripts/sync_glossary.py to refresh SignCatalog.kt"
        )


if __name__ == "__main__":
    unittest.main()
