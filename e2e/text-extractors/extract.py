"""Recibe un PDF por stdin y escribe en JSON su texto según cada extractor, sus fuentes y cuántas imágenes tiene."""
import json
import re
import subprocess
import sys
import tempfile

from pdfminer.high_level import extract_text


def run(*command):
    return subprocess.run(command, check=True, capture_output=True).stdout.decode("utf-8")


def rows(table):
    """Las filas de `pdffonts` y `pdfimages -list`, sin las dos de encabezado."""
    return [line for line in table.splitlines()[2:] if line.strip()]


def font(row):
    # name type encoding emb sub uni object ID: el tipo puede llevar espacios, así que se lee desde el final.
    flags = re.search(r"\s(yes|no)\s+(yes|no)\s+(yes|no)\s+\d+\s+\d+\s*$", row)
    return {"name": row.split()[0], "embedded": flags[1] == "yes", "unicode": flags[3] == "yes"}


with tempfile.NamedTemporaryFile(suffix=".pdf") as pdf:
    pdf.write(sys.stdin.buffer.read())
    pdf.flush()
    json.dump(
        {
            "texts": {
                "pdftotext": run("pdftotext", "-enc", "UTF-8", pdf.name, "-"),
                "pdfminer.six": extract_text(pdf.name),
            },
            "fonts": [font(row) for row in rows(run("pdffonts", pdf.name))],
            "images": len(rows(run("pdfimages", "-list", pdf.name))),
        },
        sys.stdout,
    )
