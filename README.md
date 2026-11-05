# Apply Lane

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con inteligencia artificial: adaptar el CV a cada oferta con control total del usuario, centralizar versiones y postulaciones en un solo lugar, y aprender de los resultados.

**Estado:** esqueleto del monorepo ([T01, #17](https://github.com/Apply-Lane/platform/issues/17)). Las pantallas del MVP se construyen desde T02.

## Levantar la app

Requisitos: Docker (Docker Desktop en macOS) con Compose 2.22 o más nuevo. Para correr chequeos y tests fuera de Docker, además Node 24 (`.nvmrc`) con Corepack.

```bash
git clone https://github.com/Apply-Lane/platform.git && cd platform
```

```bash
docker compose up --build --watch
```

Abrir <http://localhost:3000>: la página de inicio muestra la fecha de creación de la cuenta local, leída de PostgreSQL a través de la API. La cuenta se crea sola en el primer arranque.

- `--watch` sincroniza el código de `apps/web` y `apps/api` con los contenedores: Next y Nest recargan sin reconstruir imágenes. Cambiar dependencias, el esquema de Prisma o `packages/contracts` reconstruye la imagen afectada sola.
- Imágenes de producción, sin dependencias de desarrollo: `docker compose -f compose.yaml -f compose.prod.yaml up --build`.
- Empezar de cero (borra la base local): `docker compose down -v`.
- Puertos (solo en `127.0.0.1`): web 3000, API 3001, PostgreSQL 5432. Se cambian con `WEB_PORT`, `API_PORT` y `DB_PORT` (ver `.env.example`).
- Sin telemetría: Next y Prisma la tienen apagada, y la web no carga nada de dominios externos.

### Chequeos y tests

```bash
corepack enable && pnpm install
```

```bash
docker compose up -d --wait db && pnpm check
```

`pnpm check` corre chequeo de tipos, lint y tests de todo el monorepo; también por separado con `pnpm typecheck`, `pnpm lint` y `pnpm test`. Los tests de la API usan un PostgreSQL real, en la base `applylane_test` del contenedor `db` (o la que diga `TEST_DATABASE_URL`). La CI de GitHub Actions corre lo mismo en cada PR y además construye las imágenes de producción.

### Estructura

| Carpeta | Qué es |
|---|---|
| `apps/web` | Next: solo interfaz. Habla con la API desde el servidor (componentes de servidor), por la red interna de Compose. |
| `apps/api` | Nest: todo el dominio. Prisma 7 con PostgreSQL; esquema y migraciones en `apps/api/prisma`. |
| `packages/contracts` | Contrato HTTP entre web y API, y los esquemas Zod de lo que viaja por él. |

### Contrato tipado entre Next y Nest

El contrato se define una vez en `packages/contracts` con [oRPC](https://orpc.dev) (`@orpc/contract`) y esquemas Zod. La API lo implementa con `@orpc/nest` (`@Implement(contract.…)`), y la web lo consume con `createApiClient(baseUrl)`, que devuelve un cliente tipado. No hay tipos duplicados: si cambia un esquema del contrato, el chequeo de tipos falla en las dos apps.

Se eligió oRPC porque implementa contratos dentro de controladores de Nest, habla HTTP con rutas REST comunes (`GET /account`) y acepta Zod 4. Se descartaron ts-rest (sin soporte para Nest 12 ni Zod 4), tRPC (no tiene integración con Nest) y generar el cliente desde OpenAPI (suma un paso de generación y un archivo intermedio).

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
