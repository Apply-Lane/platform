#!/usr/bin/env bash
# other_tools.sh <carpeta>: el CV 01 pasado a DOCX por pandoc y por textutil (macOS), que no comparten código con python-docx.
set -euo pipefail
out=$1
if command -v pandoc >/dev/null; then
  pandoc "$out/01-single-column.html" -o "$out/12-pandoc.docx"
  cp "$out/expected/01-single-column.json" "$out/expected/12-pandoc.json"
fi
if command -v textutil >/dev/null; then
  textutil -convert docx "$out/01-single-column.html" -output "$out/13-textutil.docx"
  cp "$out/expected/01-single-column.json" "$out/expected/13-textutil.json"
fi
