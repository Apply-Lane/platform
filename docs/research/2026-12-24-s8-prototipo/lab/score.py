"""Compara lo que extrae cada librería con el texto esperado.

De cada dato (un puesto, una fecha, una viñeta) dice cómo salió: `whole`, entero; `glued`, pegado a otra palabra; `hyphen`,
con el guion de fin de renglón adentro; `cut`, con una palabra cortada sin rastro del guion; `split`, con otro texto en el
medio; o `lost`. Además mira el orden, si cada entrada quedó junta y qué sobró.
"""

import json
import re
import sys
import unicodedata
from bisect import bisect_left
from collections import Counter
from pathlib import Path
from statistics import median

from run_child import DOCX, PDF, command, run

OUT = Path(sys.argv[1])
REPEAT = int(sys.argv[2]) if len(sys.argv) > 2 else 3
KINDS = ["whole", "glued", "hyphen", "cut", "split", "lost"]


def norm(text):
    text = unicodedata.normalize("NFKC", text).replace("\u2010", "-").lower()
    # El guion de fin de renglón que la librería marca como tal (U+00AD, o U+FFFE en PDFium) se une sin dudar.
    text = re.sub("[\u00ad\ufffe]\\s*", "", text)
    return re.sub(r"\s+", " ", text).strip()


def words(text):
    return re.findall(r"[\w@.+#%-]*\w[+#%]*", text)


def positions(needle, text):
    return [m.start() for m in re.finditer(rf"(?<!\w){re.escape(needle)}(?!\w)", text)]


def increasing(values):
    tails = []
    for value in values:
        i = bisect_left(tails, value)
        tails[i:i + 1] = [value]
    return len(tails)


def score(expected, pages):
    text = norm("\n".join(pages))
    solid, unhyphened, bag = re.sub(r"\s", "", text), re.sub(r"-\s", "", text), Counter(words(text))
    counts, examples, found = Counter(), [], []
    repeated = Counter(norm(f["text"]) for f in expected["fields"])
    for field in expected["fields"]:
        value = norm(field["text"])
        at = positions(value, text)
        if at:
            kind = "whole"
            if len(at) == 1 and repeated[value] == 1:
                found.append((field["block"], at[0]))
        elif value in text:
            kind = "glued"
        elif value in unhyphened:
            kind = "hyphen"
        elif re.sub(r"\s", "", value) in solid:
            loose = re.search(r"\s?".join(map(re.escape, re.sub(r"\s", "", value))), text)
            kind = "cut" if loose and loose[0].count(" ") > value.count(" ") else "glued"
        elif all(bag[w] for w in words(value)):
            kind = "split"
        else:
            kind = "lost"
        counts[kind] += 1
        if kind != "whole":
            examples.append(f"{kind}: {field['text'][:60]}")
    spans = {}
    for block, at in found:
        if "[" in block and not block.startswith("title:"):
            low, high = spans.get(block, (at, at))
            spans[block] = (min(low, at), max(high, at))
    clean = sum(not any(low < at < high and other != block for other, at in found) for block, (low, high) in spans.items())
    known = Counter(words(norm(" ".join(f["text"] for f in expected["fields"]) + " " + " ".join(expected["decor"]))))
    extra = sum((bag - known).values())
    return dict(**{k: counts[k] for k in KINDS}, fields=len(expected["fields"]),
                order=round(increasing([at for _, at in found]) / max(1, len(found)), 2),
                clean=clean, blocks=len(spans), extra=extra, examples=examples)


rows = []
for path in sorted(OUT.glob("[01]*.pdf")) + sorted(OUT.glob("[01]*.docx")):
    expected = json.loads((OUT / "expected" / f"{path.stem}.json").read_text())
    for library in PDF if path.suffix == ".pdf" else DOCX:
        runs = [run(command(library, path)) for _ in range(REPEAT)]
        if runs[0]["result"] != "ok":
            print(path.name, library, runs[0]["result"], runs[0]["stderr"], file=sys.stderr)
            continue
        reply = json.loads(runs[0]["stdout"])
        texts = OUT / "text"
        texts.mkdir(exist_ok=True)
        (texts / f"{path.stem}.{library}.txt").write_text("\n\f\n".join(reply["pages"]))
        rows.append(dict(file=path.stem, library=library, **score(expected, reply["pages"]),
                         read_ms=round(median(json.loads(r["stdout"])["ms"] for r in runs)),
                         total_ms=round(median(r["seconds"] for r in runs) * 1000),
                         rss_mb=round(max(r["rss_mb"] for r in runs))))

(OUT / "extraction.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1))
print("file | library | whole/fields | glued | hyphen | cut | split | lost | order | clean blocks | extra | read ms | total ms | MB")
for r in rows:
    print(" | ".join(map(str, [r["file"], r["library"], f'{r["whole"]}/{r["fields"]}', r["glued"], r["hyphen"], r["cut"], r["split"],
                               r["lost"], r["order"], f'{r["clean"]}/{r["blocks"]}', r["extra"], r["read_ms"], r["total_ms"],
                               r["rss_mb"]])))
