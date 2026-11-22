"""Chequeos de parseo de §5.3 sobre un PDF, con seis extractores de texto.

    python check.py <pdf> <expected.json> [--json out.json]

Los extractores son de código abierto y sirven de aproximación: no son los parsers de los ATS
(Textkernel, Daxtra, Workday, Greenhouse), que no se pueden correr fuera de esos productos.
Por eso cada chequeo de texto se corre dos veces: sobre el texto tal cual y después de la
normalización Unicode NFKC, que muchos parsers aplican y que convierte «ﬁ» (U+FB01) en «fi».
"""
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

WEIRD = {
    "ligadura": re.compile("[\ufb00-\ufb06]"),
    "uso privado": re.compile("[\ue000-\uf8ff]"),
    "guion blando": re.compile("\u00ad"),
    "ancho cero / word joiner": re.compile("[\u200b-\u200d\u2060\ufeff]"),
    "reemplazo": re.compile("\ufffd"),
    "espacio duro (NBSP)": re.compile("\u00a0"),  # un regex de teléfono de un ATS podría no aceptarlo
    "letras espaciadas": re.compile(r"(?<!\S)(?:\w ){4,}\w(?!\S)"),
}


def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True).stdout.decode("utf-8", "replace")


def extract_all(pdf: Path):
    """Devuelve {extractor: [texto de cada página]}."""
    out = {}
    for name, flags in (("pdftotext", []), ("pdftotext-layout", ["-layout"]), ("pdftotext-raw", ["-raw"])):
        out[name] = run(["pdftotext", *flags, "-enc", "UTF-8", str(pdf), "-"]).split("\f")
    from pdfminer.high_level import extract_pages, extract_text  # noqa: F401
    from pdfminer.layout import LAParams
    import pdfminer.high_level as hl
    n = len(out["pdftotext"]) - (1 if out["pdftotext"][-1] == "" else 0)
    out["pdfminer.six"] = [hl.extract_text(str(pdf), page_numbers=[i], laparams=LAParams()) for i in range(n)]
    from pypdf import PdfReader
    out["pypdf"] = [p.extract_text() or "" for p in PdfReader(str(pdf)).pages]
    import pymupdf
    with pymupdf.open(str(pdf)) as doc:
        out["pymupdf"] = [p.get_text("text") for p in doc]
    pdfjs = Path(str(pdf) + ".pdfjs.txt")
    if pdfjs.exists():
        out["pdf.js"] = pdfjs.read_text("utf-8").split("\f")
    for k, pages in out.items():
        out[k] = [p for p in pages] if k != "pdftotext" else [p for p in pages if p != ""] or pages
    for k in ("pdftotext-layout", "pdftotext-raw"):
        out[k] = [p for p in out[k] if p != ""] or out[k]
    return out


def norm_text(s: str, nfkc: bool) -> str:
    if nfkc:
        s = unicodedata.normalize("NFKC", s)
    s = re.sub(r"-[ \t]*\n[ \t]*", "-", s)  # guion de una palabra compuesta partida al final de línea
    return re.sub(r"\s+", " ", s).lower().strip()


def norm_needle(s: str) -> str:
    return re.sub(r"\s+", " ", s).lower().strip()


def check_order(full: str, elements):
    cursor, missing, out_of_order = 0, [], []
    for el in elements:
        needle = norm_needle(el["text"])
        pos = full.find(needle, cursor)
        if pos >= 0:
            cursor = pos + len(needle)
            continue
        (out_of_order if full.find(needle) >= 0 else missing).append(el["text"][:60])
    return missing, out_of_order


def lines_of(pages, nfkc):
    lines = []
    for p in pages:
        for line in p.split("\n"):
            lines.append(norm_text(line, nfkc))
    return lines


def check_same_line(pages, entries, nfkc):
    """Las fechas tienen que estar en la misma línea de texto que la última parte del título."""
    lines = lines_of(pages, nfkc)
    bad = []
    for e in entries:
        anchor = norm_needle(e["titleParts"][-1])[:40]
        dates = norm_needle(e["dates"])
        cands = [ln for ln in lines if anchor and anchor in ln]
        if not cands or not any(dates in ln for ln in cands):
            bad.append(f'{e["titleParts"][-1][:40]} | {e["dates"]}')
    return bad


def check_pages(pages, entries, nfkc):
    """Cada entrada con bullets: título y todos sus bullets en la misma página."""
    # Recorre el documento en orden con un cursor: un mismo texto puede aparecer en varias
    # entradas (un puesto y el titular, una universidad como empleador y como institución).
    texts = [norm_text(p, nfkc) for p in pages]
    full, starts = "", []
    for t in texts:
        starts.append(len(full))
        full += t + " "

    def page_at(offset):
        return max(i for i, s in enumerate(starts) if s <= offset)

    cursor, split = 0, []
    for e in entries:
        found = []
        for s in [*e["titleParts"], *e["bullets"]]:
            n = norm_needle(s)[:50]
            pos = full.find(n, cursor)
            if pos < 0:
                continue  # lo reporta el chequeo de orden
            found.append(page_at(pos))
            cursor = pos + len(n)
        if len(set(found)) > 1:
            split.append(e["titleParts"][0][:40])
    return split


def file_checks(pdf: Path):
    info = run(["pdfinfo", str(pdf)])
    fonts = run(["pdffonts", str(pdf)]).splitlines()[2:]
    images = run(["pdfimages", "-list", str(pdf)]).splitlines()[2:]
    get = lambda k: (re.search(rf"^{k}:\s+(.*)$", info, re.M) or [None, None])[1]
    font_rows = [f.split() for f in fonts if f.strip()]
    return {
        "bytes": pdf.stat().st_size,
        "pages": int(get("Pages") or 0),
        "pageSize": get("Page size"),
        "tagged": get("Tagged"),
        "producer": get("Producer"),
        "pdfVersion": get("PDF version"),
        "fonts": [r[0] for r in font_rows],
        "fontsAllEmbedded": all(len(r) >= 5 and r[-5] == "yes" for r in font_rows) if font_rows else None,
        "fontsAllUnicode": all(len(r) >= 5 and r[-3] == "yes" for r in font_rows) if font_rows else None,
        "images": len([i for i in images if i.strip()]),
    }


def main():
    pdf, expected_path = Path(sys.argv[1]), Path(sys.argv[2])
    exp = json.loads(expected_path.read_text("utf-8"))
    extracted = extract_all(pdf)
    report = {"pdf": pdf.name, "expected": expected_path.name, "file": file_checks(pdf), "extractors": {}}
    for name, pages in extracted.items():
        raw_joined = "\n".join(pages)
        r = {"weird": {k: len(rx.findall(raw_joined)) for k, rx in WEIRD.items() if rx.findall(raw_joined)}}
        for mode, nfkc in (("raw", False), ("nfkc", True)):
            full = norm_text(raw_joined, nfkc)
            missing, ooo = check_order(full, exp["elements"])
            res = {"elements": len(exp["elements"]), "missing": missing}
            if not exp.get("contentOnly"):
                res["outOfOrder"] = ooo
            else:
                res["foundElsewhere"] = len(ooo)  # en los originales no se exige el orden del template
            res["emailCount"] = full.count(norm_needle(exp["contact"]["email"])) if exp["contact"]["email"] else None
            res["phoneCount"] = full.count(norm_needle(exp["contact"]["phone"])) if exp["contact"]["phone"] else None
            res["linksMissing"] = [l for l in exp["links"] if norm_needle(l) not in full]
            res["datesNotOnTitleLine"] = check_same_line(pages, exp["entries"], nfkc)
            if len(pages) > 1:
                res["entriesSplitAcrossPages"] = check_pages(pages, exp["pageEntries"], nfkc)
            r[mode] = res
        report["extractors"][name] = r
    out = json.dumps(report, ensure_ascii=False, indent=1)
    if "--json" in sys.argv:
        Path(sys.argv[sys.argv.index("--json") + 1]).write_text(out, "utf-8")
    else:
        print(out)


if __name__ == "__main__":
    main()
