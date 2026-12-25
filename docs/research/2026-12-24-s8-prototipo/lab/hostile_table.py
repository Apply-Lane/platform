"""python hostile_table.py <resultado.jsonl>: una fila por archivo y una columna por librería."""

import collections
import json
import sys

rows = [json.loads(line) for line in open(sys.argv[1])]
libraries = list(dict.fromkeys(r["library"] for r in rows))
table = collections.defaultdict(dict)
for r in rows:
    cell = f'{r["result"]} {r["seconds"]} s {r["rss_mb"]} MB'
    table[f'{r["file"]} ({r["kb"]} KB)'][r["library"]] = cell + (f' {r["chars"]}c' if r["chars"] else "") + (" LEAK" if r["leaked"] else "")
print("| archivo |", " | ".join(libraries), "|")
for name, cells in table.items():
    print("|", name, "|", " | ".join(cells.get(library, "") for library in libraries), "|")
