#!/usr/bin/env python3
"""Package the Conquer Apply extension.

  python3 scripts/build_extension.py            -> dist/conquer-apply/ and dist/conquer-apply.zip (to install)
  python3 scripts/build_extension.py --test     -> dist/conquer-apply-test/ (also runs on localhost, for tests only)
"""
import json
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "extension"
TEST = "--test" in sys.argv
OUT = ROOT / "dist" / ("conquer-apply-test" if TEST else "conquer-apply")

if OUT.exists():
    shutil.rmtree(OUT)
shutil.copytree(SRC, OUT, ignore=shutil.ignore_patterns("manifest.base.json", "*.md~", ".DS_Store"))
m = json.loads((SRC / "manifest.base.json").read_text())
if TEST:
    local = ["http://localhost/*", "http://127.0.0.1/*"]
    m["name"] += " (test)"
    m["host_permissions"] += local
    for cs in m["content_scripts"]:
        cs["matches"] += local
(OUT / "manifest.json").write_text(json.dumps(m, indent=2) + "\n")

if not TEST:
    z = OUT.with_suffix(".zip")
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as f:
        for p in sorted(OUT.rglob("*")):
            if p.is_file():
                f.write(p, Path("conquer-apply") / p.relative_to(OUT))
    shutil.copy(z, ROOT / "beta" / "conquer-apply.zip")  # served next to the app for the "Download" link
    print(json.dumps({"folder": str(OUT), "zip": str(z), "bytes": z.stat().st_size}))
else:
    print(json.dumps({"folder": str(OUT)}))
