## Resumen por modelo y tarea

| Modelo | Tarea | Llamadas | Válidas al 1.er intento | Reintento por salida inválida | Fallidas | Empresa | Puesto | Fecha | Latencia p50 / p95 (s) | Tokens entrada / salida (prom.) | Costo prom. (US$) | Costo total |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| claude-haiku-5-5 | analysis | 20 | 20 | 0 | 0 | — | — | — | 12.6 / 18.4 | 4610 / 2977 | 0.0019 | 0.039 |
| claude-haiku-5-5 | extract | 20 | 20 | 0 | 0 | 20/20 | 20/20 | 20/20 | 1.5 / 2.5 | 3084 / 47 | 0.0003 | 0.007 |
| claude-opus-5-5 | analysis | 10 | 10 | 0 | 0 | — | — | — | 10.8 / 15.9 | 4610 / 1242 | 0.0433 | 0.433 |
| claude-opus-5-5 | extract | 10 | 10 | 0 | 0 | 10/10 | 10/10 | 10/10 | 1.8 / 3.6 | 3084 / 45 | 0.0132 | 0.132 |
| claude-sonnet-5-5 | analysis | 20 | 20 | 0 | 0 | — | — | — | 6.7 / 10.5 | 4610 / 952 | 0.0187 | 0.375 |
| claude-sonnet-5-5 | extract | 20 | 20 | 0 | 0 | 20/20 | 20/20 | 20/20 | 1.7 / 2.6 | 3084 / 45 | 0.0066 | 0.132 |
| qwen3 | analysis | 4 | 0 | 0 | 4 (invalid_output, timeout) | — | — | — | — / — | 0 / 0 | 0.0000 | 0.000 |
| qwen3 | extract | 10 | 9 | 0 | 1 (invalid_output) | 9/9 | 9/9 | 4/9 | 80.2 / 127.9 | 1650 / 40 | 0.0000 | 0.000 |

## Análisis anidado por modelo

| Modelo | Requisitos por oferta (prom., mín.–máx.) | Cubiertos | Refs citadas por requisito cubierto | Diferencia de cantidad entre corridas (prom.) |
|---|---|---|---|---|
| claude-haiku-5-5 | 14.2 (6–26) | 55% | 1.9 | 1.6 |
| claude-opus-5-5 | 14.5 (6–24) | 46% | 2.1 | — |
| claude-sonnet-5-5 | 12.2 (6–20) | 50% | 2.2 | 1.3 |

## Por oferta (corrida 1)

| Oferta | claude-haiku-5-5 | claude-opus-5-5 | claude-sonnet-5-5 | qwen3 |
|---|---|---|---|---|
| 01 (es) | ✓✓✓ 1.6s · 3/7 10.7s | ✓✓✓ 1.8s · 2/6 7.3s | ✓✓✓ 2.2s · 2/6 3.6s | ✓✓✗ 8.7s · invalid_output |
| 02 (en) | ✓✓✓ 2.5s · 5/13 10.8s | ✓✓✓ 1.7s · 4/13 6.5s | ✓✓✓ 2.1s · 3/10 4.7s | ✓✓✗ 43.0s · — |
| 03 (en) | ✓✓✓ 1.2s · 8/13 18.9s | ✓✓✓ 3.6s · 2/10 11.6s | ✓✓✓ 1.6s · 3/13 6.4s | ✓✓✗ 127.9s · — |
| 04 (en) | ✓✓✓ 0.9s · 9/12 12.6s | ✓✓✓ 1.8s · 6/14 12.1s | ✓✓✓ 1.8s · 5/10 5.1s | ✓✓✗ 80.2s · invalid_output |
| 05 (en) | ✓✓✓ 1.8s · 5/14 12.8s | ✓✓✓ 2.0s · 4/14 14.0s | ✓✓✓ 1.6s · 2/13 5.4s | ✓✓✗ 38.0s · — |
| 06 (en) | ✓✓✓ 1.5s · 8/14 11.6s | ✓✓✓ 2.1s · 8/20 9.6s | ✓✓✓ 1.6s · 8/16 9.5s | ✓✓✓ 38.6s · timeout |
| 07 (es) | ✓✓✓ 1.0s · 10/13 14.5s | ✓✓✓ 1.9s · 7/13 7.4s | ✓✓✓ 1.3s · 9/12 6.7s | ✓✓✓ 95.9s · timeout |
| 08 (es) | ✓✓✓ 1.6s · 14/23 14.9s | ✓✓✓ 1.6s · 14/24 12.4s | ✓✓✓ 1.7s · 11/16 11.1s | ✓✓✓ 123.2s · — |
| 09 (es) | ✓✓✓ 2.5s · 9/12 14.4s | ✓✓✓ 1.8s · 10/14 15.9s | ✓✓✓ 1.8s · 9/10 7.1s | ✓✓✓ 107.1s · — |
| 10 (es) | ✓✓✓ 1.0s · 12/21 15.5s | ✓✓✓ 2.0s · 10/17 10.8s | ✓✓✓ 4.0s · 6/13 6.1s | invalid_output · — |

## Errores de extracción

- qwen3 oferta 01 corrida 1: {'company': 'Kavak', 'role': 'Senior Software Engineer', 'publishedAt': '2026-12-02'}
- qwen3 oferta 02 corrida 1: {'company': 'VTEX', 'role': 'Senior Software Engineer, Backend', 'publishedAt': '2026-12-02'}
- qwen3 oferta 03 corrida 1: {'company': 'VTEX', 'role': 'Senior Software Engineer (Platform Engineer), Cloud Storage', 'publishedAt': '2026-12-02'}
- qwen3 oferta 04 corrida 1: {'company': 'Wildlife', 'role': 'Associate Data Engineer', 'publishedAt': '2026-12-02'}
- qwen3 oferta 05 corrida 1: {'company': 'Mural', 'role': 'Senior Software Engineer, Growth', 'publishedAt': '2026-12-02'}

## Reintentos e inválidos

- qwen3 extract 10 corrida 1: ok=False code=invalid_output invalid=None detail=schema: publishedAt: publishedAt must match /^\d{4}-\d{2}-\d{2}$/ regular expression | schema: publishedAt: publishedAt must match /^\d{4}-\d{2}-\d{2}$/ regular expression
- qwen3 analysis 01 corrida 1: ok=False code=invalid_output invalid=None detail=schema: requirements.0.coveredBy: coveredBy must contain no more than 10 elements | schema: requirements.0.coveredBy: coveredBy must contain no more than 10 elements
- qwen3 analysis 04 corrida 1: ok=False code=invalid_output invalid=None detail=schema: requirements.0.coveredBy: coveredBy must contain no more than 10 elements; requirements.1.coveredBy: coveredBy must contain no more than 10 elements | schema: requirements.0.coveredBy: coveredBy must contain no more than 10 elements; requirements.1.coveredBy: coveredBy must contain no more t
- qwen3 analysis 06 corrida 1: ok=False code=timeout invalid=None detail=None
- qwen3 analysis 07 corrida 1: ok=False code=timeout invalid=None detail=None

Total gastado: US$1.118 en 114 llamadas
