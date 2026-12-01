"""Refresh the local IBGE cache and publish it only after validating all states."""
import argparse
import json
import os
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.ibge_localities import IBGE_URL, SHIPPED_CACHE, compile_localities


def refresh(output, input_path=None):
    if input_path:
        rows = json.loads(input_path.read_text(encoding="utf-8-sig"))
    else:
        with urlopen(IBGE_URL, timeout=25) as response:
            rows = json.load(response)
    snapshot = {
        "url": IBGE_URL,
        "imported_at": datetime.now(timezone.utc).date().isoformat(),
        "states": compile_localities(rows),
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=output.parent, delete=False) as stream:
        tmp = Path(stream.name)
    try:
        with tmp.open("w", encoding="utf-8") as stream:
            json.dump(snapshot, stream, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
            stream.write("\n")
        os.replace(tmp, output)
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=SHIPPED_CACHE)
    parser.add_argument("--input", type=Path, help="Resposta JSON previamente baixada da API do IBGE.")
    args = parser.parse_args()
    refresh(args.output, args.input)
