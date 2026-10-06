"""Report BIM test metrics from a results file, or say that evaluation has not been run.

The file, when present, must be produced by a signer-held-out test.
This script does not invent accuracy, precision, recall, or F1.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "dataset" / "results.json"
PENDING = "Evaluation pending"


def main():
    if not RESULTS.is_file():
        print(PENDING)
        print("Supported signs are listed in web/data/bim-vocabulary.js.")
        print("Add dataset/results.json after a test on signers who were not used for reference films.")
        return 0
    data = json.loads(RESULTS.read_text(encoding="utf-8"))
    required = ["accuracy", "precision", "recall", "f1", "samples"]
    missing = [key for key in required if key not in data]
    if missing:
        print(PENDING)
        print("results.json is missing: " + ", ".join(missing))
        return 1
    for key in required:
        print(key + ": " + str(data[key]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
