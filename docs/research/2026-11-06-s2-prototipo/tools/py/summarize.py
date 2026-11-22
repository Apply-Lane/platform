"""Resume los JSON de check.py en una tabla: una fila por PDF, fallas contadas por extractor.

    python summarize.py <dir de checks> > summary.tsv

Columnas: archivo, páginas, KB, etiquetado, y para el texto tal cual (raw) y normalizado (nfkc):
cuántos extractores fallan en cada chequeo, de cuántos.
"""
import json
import sys
from pathlib import Path

CHECKS = [
    ("faltan", "missing"),
    ("desorden", "outOfOrder"),
    ("fechas", "datesNotOnTitleLine"),
    ("cortes", "entriesSplitAcrossPages"),
    ("links", "linksMissing"),
]


def fails(r, key, extra):
    v = r.get(key)
    if v is None:
        return False
    return bool(v) if isinstance(v, list) else False


def main():
    rows = []
    header = ["pdf", "pág", "KB", "tagged", "imgs", "fuentesOK"]
    for label, _ in CHECKS:
        header += [f"{label}", f"{label}·nfkc"]
    header += ["contacto≠1", "raros", "extractores"]
    rows.append(header)
    for f in sorted(Path(sys.argv[1]).glob("*.json")):
        d = json.loads(f.read_text("utf-8"))
        ex = d["extractors"]
        n = len(ex)
        fi = d["file"]
        row = [f.stem, str(fi["pages"]), f'{fi["bytes"] / 1024:.1f}', str(fi["tagged"]), str(fi["images"]),
               "sí" if fi["fontsAllEmbedded"] and fi["fontsAllUnicode"] else "no"]
        for _, key in CHECKS:
            for mode in ("raw", "nfkc"):
                c = sum(1 for r in ex.values() if fails(r[mode], key, None))
                applicable = sum(1 for r in ex.values() if key in r[mode])
                row.append(f"{c}/{n}" if applicable else "–")
        contact_bad = sum(1 for r in ex.values() if r["raw"]["emailCount"] not in (None, 1) or r["raw"]["phoneCount"] not in (None, 1))
        weird = sorted({k for r in ex.values() for k in r["weird"]})
        row += [f"{contact_bad}/{n}", ",".join(weird) or "–", ",".join(ex)]
        rows.append(row)
    for r in rows:
        print("\t".join(r))


if __name__ == "__main__":
    main()
