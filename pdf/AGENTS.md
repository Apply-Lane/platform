# pdf/: el servicio que imprime HTML en PDF

Recibe un HTML completo y devuelve el PDF que imprime Chrome. No conoce el CV: el template vive en `back/src/cv`. Por qué es así: [ADR-0007](../docs/adr/0007-pdf-y-vista-previa.md). Solo le habla `backend`, a través de `PdfClient` (`back/src/pdf`).

| Pedido | Respuesta |
|---|---|
| `POST /pdf` con el HTML en el cuerpo | 200 con el PDF; 413 si pasa de 2 MB; 503 con `Retry-After` si la cola está llena; 504 si pasaron 15 s, con la espera en la cola incluida; 500 si no se pudo imprimir |
| `GET /health` | 200 si Chrome responde, con cuántos pedidos se imprimen y cuántos esperan; 503 si no |

- `src/server.ts`: HTTP, límites (`LIMITS`) y cola. `src/chrome-printer.ts`: Chrome. `src/chrome.ts`: qué Chrome, el que fija Puppeteer.
- Node corre el TypeScript sin compilarlo: nada de `enum`, `namespace` ni propiedades en el constructor (`erasableSyntaxOnly`), y los imports llevan `.ts`.
- El HTML puede ser hostil. Un cambio en cómo se carga la página suma su caso a `test/hostile.spec.ts`.
- Se loguean conteos, duraciones y resultados, nunca el HTML.

## Chequeos

```bash
npm ci
npm run browser   # una vez, y cada vez que sube Puppeteer: baja Chrome a ~/.cache/puppeteer
npm run check
```

Los tests usan Chrome real en el host. Que el contenedor quede aislado lo comprueba `e2e/scripts/pdf-network.sh`, que corre con `npm run stack` en `e2e/`.
