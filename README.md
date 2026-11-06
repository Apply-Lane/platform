# Apply Lane

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con inteligencia artificial: adaptar el CV a cada oferta con control total del usuario, centralizar versiones y postulaciones en un solo lugar, y aprender de los resultados.

**Estado:** MVP en construcción. Están hechos el esqueleto de la app ([T01, #17](https://github.com/Apply-Lane/platform/issues/17)) y el shell con la navegación ([T02, #18](https://github.com/Apply-Lane/platform/issues/18)).

## Documentación

- [Alcance del MVP](docs/product/alcance-mvp.md): qué entra, qué no, anti-objetivos, prioridad de construcción y post-MVP. Es el documento vigente.
- [Visión del producto](docs/product/vision.md): problema, propuesta de valor, funcionalidades, integraciones y flujo ideal. Origen de todo; donde difiera del alcance, manda el alcance.
- [Glosario](GLOSSARY.md): vocabulario del dominio.
- [Decisiones (ADR)](docs/adr/): las difíciles de revertir y por qué.
- [Preguntas abiertas](docs/product/preguntas-abiertas.md): las 28 preguntas con las que se definió el MVP, con su decisión. Para sumar preguntas nuevas.
- [Investigación](docs/research/): notas con fuentes sobre temas puntuales (por ejemplo, qué filtran los ATS).
- [Diseño](docs/design/direccion-de-diseno.md): dirección de diseño, tokens, referencias y la galería de mocks clickeables (`docs/design/mocks/index.html`, se abre desde el clon sin servidor).
- [Documento original en Google Docs](https://docs.google.com/document/d/18FOeUac_fRDOq0wDrjwpegLrU7ado4vsla70Igt0bco/edit): origen histórico de la visión. Desde el 2026-11-01 la fuente de verdad es este repo.

## Cómo trabajamos

- Documentación en español, con nombres de entidades y código en inglés.
- El trabajo se trackea en GitHub Issues de este repo. Cambios por PR a `main`.
- Las decisiones difíciles de revertir se registran como ADR en `docs/adr/`.
- Instrucciones para agentes en [AGENTS.md](AGENTS.md).

## Roadmap de documentación

1. **Base** (hecha, 2026-11-01): visión, glosario inicial y preguntas abiertas.
2. **Mapa de visión completo** (hecha, 2026-11-01): las 28 preguntas decididas, `alcance-mvp.md`, glosario completo y tres ADRs.
3. **Diseño y tickets** (en curso, [issue #2](https://github.com/Apply-Lane/platform/issues/2)): [dirección de diseño](docs/design/direccion-de-diseno.md) y [mocks clickeables](docs/design/mocks/index.html) de las pantallas del MVP (hechos, 2026-11-02); quedan el ADR del stack, los docs por funcionalidad en `docs/product/features/` con user stories y criterios de aceptación, y de ahí los tickets en GitHub Issues.

## Levantar la app

Requisitos: Docker (Docker Desktop en macOS) con Compose 2.22 o más nuevo. Para correr chequeos y tests fuera de Docker, además Node 24 (`.nvmrc`).

```bash
git clone https://github.com/Apply-Lane/platform.git && cd platform
```

```bash
docker compose up --build --watch
```

Abrir <http://localhost:3000>. La cuenta local se crea sola en el primer arranque; la sección Cuenta muestra su fecha de creación, leída de PostgreSQL a través del back. La documentación de la API (Swagger) queda en <http://localhost:3001/api/docs>.

| Contenedor | Qué corre | Puerto |
|---|---|---|
| `frontend` | Next (`front/`) | 3000 |
| `backend` | Nest (`back/`), rutas bajo `/api` | 3001 |
| `db` | PostgreSQL 17 | 5432 |

- `--watch` sincroniza el código de `front/` y `back/` con los contenedores: Next y Nest recargan sin reconstruir imágenes. Cambiar dependencias o el esquema de Prisma reconstruye la imagen afectada sola.
- Imágenes de producción, sin dependencias de desarrollo: `docker compose -f compose.yaml -f compose.prod.yaml up --build`.
- Empezar de cero (borra la base local): `docker compose down -v`.
- Los puertos escuchan solo en `127.0.0.1` y se cambian con `WEB_PORT`, `API_PORT` y `DB_PORT` (ver `.env.example`).
- Sin telemetría: Next y Prisma la tienen apagada, y el front no carga nada de dominios externos.

## Estructura

`front/` y `back/` son dos proyectos independientes: cada uno tiene su `package.json`, su `package-lock.json`, su configuración de TypeScript y ESLint, y su Dockerfile. No comparten código.

| Carpeta | Qué es |
|---|---|
| `back/` | Nest 12: todo el dominio. Prisma 7 con PostgreSQL (esquema y migraciones en `back/prisma`). Documenta la API con Swagger y exporta `back/openapi.json`. |
| `front/` | Next 16 con Tailwind v4: solo interfaz. Los estilos usan solo los tokens de `front/src/styles/tokens.css`, copia de `docs/design/mocks/tokens.css` (`npm run tokens:sync`; la CI falla si difieren). Habla con el back desde el servidor (componentes de servidor), por la red interna de Compose; el navegador nunca llama al back. |

### Cómo se conectan

El back define cada respuesta como un DTO de Nest con `@ApiProperty` (y valida las entradas con `class-validator`). Swagger arma con eso el documento OpenAPI, que se commitea como `back/openapi.json`. El front genera sus tipos desde ese archivo con `openapi-typescript` (`front/src/api/schema.d.ts`, también commiteado) y llama al back con `openapi-fetch`, que queda tipado por ruta: `api.GET('/api/account')`.

Cuando cambia algo de la API en el back:

```bash
npm run api:sync
```

Regenera `back/openapi.json` y `front/src/api/schema.d.ts`; si el cambio rompe al front, su chequeo de tipos lo marca. La CI falla si alguno de los dos archivos quedó desactualizado.

Se eligió así para que front y back no compartan código, como en otros proyectos del equipo, y el front igual tenga tipos de la API sin escribirlos a mano. Se descartaron oRPC con un paquete compartido (acopla front y back a un contrato en común), tRPC (no tiene integración con Nest) y axios con tipos a mano (los cambios del back rompen al front recién en ejecución).

## Chequeos y tests

Cada proyecto se instala y se chequea por separado:

```bash
cd back && npm install && cd ../front && npm install
```

```bash
docker compose up -d --wait db
```

```bash
npm run check
```

En la raíz, `npm run check` corre `npm run check` de `back/` y de `front/`: chequeo de tipos, lint y tests (también se corren por separado con `npm run typecheck`, `npm run lint` y `npm test` dentro de cada carpeta). Los tests del back usan un PostgreSQL real, en la base `applylane_test` del contenedor `db` (o la que diga `TEST_DATABASE_URL`). La CI de GitHub Actions corre lo mismo en cada PR, verifica que `openapi.json` y `schema.d.ts` estén al día y construye las imágenes de producción.
