import json, sys, statistics as st
from collections import defaultdict

rows = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]


def pct(xs, p):
    xs = sorted(xs)
    if not xs:
        return None
    k = max(0, min(len(xs) - 1, round(p / 100 * (len(xs) - 1))))
    return xs[k]


def s(ms):
    return f"{ms/1000:.1f}" if ms is not None else "—"


groups = defaultdict(list)
for r in rows:
    groups[(r["model"], r["task"])].append(r)

print("## Resumen por modelo y tarea\n")
print("| Modelo | Tarea | Llamadas | Válidas al 1.er intento | Reintento por salida inválida | Fallidas | Empresa | Puesto | Fecha | Latencia p50 / p95 (s) | Tokens entrada / salida (prom.) | Costo prom. (US$) | Costo total |")
print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
for (model, task), rs in sorted(groups.items()):
    ok = [r for r in rs if r["ok"]]
    first = sum(1 for r in ok if r.get("attempts") == 1)
    retried = sum(1 for r in ok if r.get("attempts", 1) > 1)
    failed = [r for r in rs if not r["ok"]]
    lat = [r["durationMs"] for r in ok if r.get("durationMs") is not None]
    inp = st.mean([r.get("inputTokens", 0) for r in ok]) if ok else 0
    out = st.mean([r.get("outputTokens", 0) for r in ok]) if ok else 0
    cost = [r.get("costUsd", 0) for r in rs]
    if task == "extract":
        c = f"{sum(r['companyOk'] for r in ok)}/{len(ok)}"
        p = f"{sum(r['roleOk'] for r in ok)}/{len(ok)}"
        d = f"{sum(r['dateOk'] for r in ok)}/{len(ok)}"
    else:
        c = p = d = "—"
    fails = ", ".join(sorted({r.get("code", "?") for r in failed}))
    print(f"| {model} | {task} | {len(rs)} | {first} | {retried} | {len(failed)}{' (' + fails + ')' if fails else ''} | {c} | {p} | {d} | {s(pct(lat,50))} / {s(pct(lat,95))} | {inp:.0f} / {out:.0f} | {st.mean(cost):.4f} | {sum(cost):.3f} |")

print("\n## Análisis anidado por modelo\n")
print("| Modelo | Requisitos por oferta (prom., mín.–máx.) | Cubiertos | Refs citadas por requisito cubierto | Diferencia de cantidad entre corridas (prom.) |")
print("|---|---|---|---|---|")
for (model, task), rs in sorted(groups.items()):
    if task != "analysis":
        continue
    ok = [r for r in rs if r["ok"]]
    if not ok:
        continue
    reqs = [r["requirements"] for r in ok]
    cov = sum(r["covered"] for r in ok) / max(1, sum(reqs))
    refs = sum(r["refsCited"] for r in ok) / max(1, sum(r["covered"] for r in ok))
    by_offer = defaultdict(list)
    for r in ok:
        by_offer[r["offer"]].append(r["requirements"])
    diffs = [max(v) - min(v) for v in by_offer.values() if len(v) > 1]
    print(f"| {model} | {st.mean(reqs):.1f} ({min(reqs)}–{max(reqs)}) | {cov:.0%} | {refs:.1f} | {st.mean(diffs):.1f} |" if diffs else f"| {model} | {st.mean(reqs):.1f} ({min(reqs)}–{max(reqs)}) | {cov:.0%} | {refs:.1f} | — |")

print("\n## Por oferta (corrida 1)\n")
models = sorted({r["model"] for r in rows})
print("| Oferta | " + " | ".join(models) + " |")
print("|---|" + "---|" * len(models))
for oid in sorted({r["offer"] for r in rows}):
    cells = []
    for m in models:
        ex = next((r for r in rows if r["offer"] == oid and r["model"] == m and r["task"] == "extract" and r["run"] == 1), None)
        an = next((r for r in rows if r["offer"] == oid and r["model"] == m and r["task"] == "analysis" and r["run"] == 1), None)
        e = "—" if not ex else (("".join("✓" if ex[k] else "✗" for k in ("companyOk", "roleOk", "dateOk")) + f" {s(ex['durationMs'])}s") if ex["ok"] else ex.get("code"))
        a = "—" if not an else (f"{an['covered']}/{an['requirements']} {s(an['durationMs'])}s" if an["ok"] else an.get("code"))
        cells.append(f"{e} · {a}")
    lang = next(r["lang"] for r in rows if r["offer"] == oid)
    print(f"| {oid} ({lang}) | " + " | ".join(cells) + " |")

print("\n## Errores de extracción\n")
for r in rows:
    if r["task"] == "extract" and r["ok"] and not (r["companyOk"] and r["roleOk"] and r["dateOk"]):
        print(f"- {r['model']} oferta {r['offer']} corrida {r['run']}: {r['got']}")
print("\n## Reintentos e inválidos\n")
for r in rows:
    if r.get("invalid") or not r["ok"]:
        print(f"- {r['model']} {r['task']} {r['offer']} corrida {r['run']}: ok={r['ok']} code={r.get('code')} invalid={r.get('invalid')} detail={r.get('detail')}")
print(f"\nTotal gastado: US${sum(r.get('costUsd', 0) for r in rows):.3f} en {len(rows)} llamadas")
