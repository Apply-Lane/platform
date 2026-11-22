"""Líneas de texto de cada página de un PDF, con su posición, según pdftotext -bbox-layout.

    python pdf_lines.py <pdf>... → escribe <pdf>.lines.json
    {"pages": [{"width": pt, "height": pt, "lines": [{"x": pt, "y": pt, "text": "..."}]}]}
"""
import html
import json
import re
import subprocess
import sys

for pdf in sys.argv[1:]:
    xml = subprocess.run(["pdftotext", "-bbox-layout", pdf, "-"], check=True, capture_output=True).stdout.decode("utf-8")
    pages = []
    for pm in re.finditer(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', xml, re.S):
        lines = []
        for lm in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>(.*?)</line>', pm.group(3), re.S):
            words = [html.unescape(w) for w in re.findall(r"<word[^>]*>(.*?)</word>", lm.group(3), re.S)]
            lines.append({"x": float(lm.group(1)), "y": float(lm.group(2)), "text": " ".join(words)})
        lines.sort(key=lambda l: (round(l["y"], 1), l["x"]))
        pages.append({"width": float(pm.group(1)), "height": float(pm.group(2)), "lines": lines})
    with open(pdf + ".lines.json", "w", encoding="utf-8") as f:
        json.dump({"pages": pages}, f, ensure_ascii=False)
