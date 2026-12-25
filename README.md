# Apply Lane

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con inteligencia artificial: adaptar el CV a cada oferta con control total del usuario, centralizar versiones y postulaciones en un solo lugar, y aprender de los resultados.

**Estado:** MVP en construcción, etapa 1. Qué está hecho, qué está en curso y qué sigue: el [plan maestro del MVP (#76)](https://github.com/Apply-Lane/platform/issues/76) y el [Project «Apply Lane: MVP»](https://github.com/orgs/Apply-Lane/projects/1).

## Documentación

- [Alcance del MVP](docs/product/alcance-mvp.md): qué entra, qué no, anti-objetivos, prioridad de construcción y post-MVP. Es el documento vigente.
- [Visión del producto](docs/product/vision.md): problema, propuesta de valor, funcionalidades, integraciones y flujo ideal. Origen de todo; donde difiera del alcance, manda el alcance.
- [Glosario](GLOSSARY.md): vocabulario del dominio.
- [Decisiones (ADR)](docs/adr/): las difíciles de revertir y por qué.
- [Preguntas abiertas](docs/product/preguntas-abiertas.md): las 28 preguntas con las que se definió el MVP y las que se sumaron después, con su decisión. Para sumar preguntas nuevas.
- [Investigación](docs/research/): notas con fuentes sobre temas puntuales (por ejemplo, qué filtran los ATS).
- [Diseño](docs/design/direccion-de-diseno.md): dirección de diseño, tokens y referencias. Las pantallas se iteran en el archivo de Figma «Apply Lane» (link en el doc); la galería de mocks clickeables (`docs/design/mocks/index.html`, se abre desde el clon sin servidor) sirve para explorar variantes de una pantalla puntual.
- [Documento original en Google Docs](https://docs.google.com/document/d/18FOeUac_fRDOq0wDrjwpegLrU7ado4vsla70Igt0bco/edit): origen histórico de la visión. Desde el 2026-11-01 la fuente de verdad es este repo.

## Cómo trabajamos

- Documentación en español, con nombres de entidades y código en inglés.
- El trabajo se trackea en GitHub Issues de este repo. Cambios por PR a `main`.
- Ramas, commits, títulos de PR y comentarios de review siguen un formato; la CI valida los tres primeros en cada PR. Detalle en [AGENTS.md](AGENTS.md#convenciones).

  | Qué | Formato | Ejemplo |
  |---|---|---|
  | Rama | [Conventional Branch](https://conventionalbranch.org/): `<tipo>/<número de issue>-<slug>` | `feat/19-cargar-cv-base` |
  | Commit | [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/): `tipo(ámbito): descripción`, en español | `fix(back): la fecha de postulación se guarda en UTC` |
  | Título de PR | Igual que un commit | `feat(front): cargar el CV base desde un PDF` |
  | Comentario de review | [Conventional Comments](https://conventionalcomments.org/), skill `conventional-comments` | `issue (blocking): el endpoint devuelve el CV de otra cuenta` |
- Las decisiones difíciles de revertir se registran como ADR en `docs/adr/`.
- Instrucciones para agentes en [AGENTS.md](AGENTS.md).

## Roadmap de documentación

1. **Base** (hecha, 2026-11-01): visión, glosario inicial y preguntas abiertas.
2. **Mapa de visión completo** (hecha, 2026-11-01): las 28 preguntas decididas, `alcance-mvp.md`, glosario completo y tres ADRs.
3. **Diseño y tickets** (hecha, 2026-11-05, [issue #2](https://github.com/Apply-Lane/platform/issues/2)): [dirección de diseño](docs/design/direccion-de-diseno.md), mocks de las pantallas del MVP, el [ADR del stack](docs/adr/0004-stack.md), los [docs por funcionalidad](docs/product/features/) con user stories y criterios de aceptación, y los tickets en GitHub Issues.
4. **Construcción del MVP** (en curso): el trabajo se sigue en los issues, ordenado en el [plan maestro (#76)](https://github.com/Apply-Lane/platform/issues/76) y en el [Project «Apply Lane: MVP»](https://github.com/orgs/Apply-Lane/projects/1). Las decisiones nuevas quedan como ADR en `docs/adr/` y la investigación de cada spike, en `docs/research/`.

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
| `pdf` | Chrome headless (`pdf/`), imprime HTML en PDF para `backend` | ninguno: red interna, sin salida a internet |

- `--watch` sincroniza el código de `front/`, `back/` y `pdf/` con los contenedores: recargan sin reconstruir imágenes. Cambiar dependencias o el esquema de Prisma reconstruye la imagen afectada sola.
- Datos de ejemplo para ver las pantallas con contenido: `npm run db:seed`, con la app levantada. Correrlo de nuevo no duplica ni pisa nada, y vuelve a crear los ejemplos que hayas borrado. `npm run db:seed -- --reset` los borra y los vuelve a cargar, sin tocar lo que creaste vos; conserva y nombra los editados, que son los que ya no coinciden con el código: porque los cambiaste vos o porque cambió el ejemplo. Con `--reset --discard-edits` borra también esos. Un CV que exportaste se conserva siempre. Se niega con las imágenes de producción y con una base que no sea local.
- Imágenes de producción, sin dependencias de desarrollo: `docker compose -f compose.yaml -f compose.prod.yaml up --build`.
- Empezar de cero (borra la base local): `docker compose down -v`. **Borra todos tus datos sin preguntar**: antes, `npm run db:backup` (ver [Tus datos](#tus-datos)).
- Los puertos escuchan solo en `127.0.0.1` y se cambian con `WEB_PORT`, `API_PORT` y `DB_PORT` (ver `.env.example`).
- Logs de cada contenedor: `docker compose logs -f backend` (o `frontend`, `db`, `pdf`; sin nombre, todos). Los del back y los de `pdf` son JSON, una línea por registro (en el back, con su `requestId`), y nunca llevan el contenido de un pedido; el nivel de los del back se cambia con `LOG_LEVEL`. Si un contenedor no arranca por configuración, el error está ahí y nombra la variable.
- El back fuera de Compose necesita `PDF_URL`: `http://pdf:3002` solo resuelve adentro y el contenedor `pdf` no publica puertos. Con el servicio en el host (`npm ci`, `npm run browser` y `npm start` en `pdf/`) es `http://localhost:3002`; para no usarlo, `fake`, que no genera un PDF que se pueda abrir.
- Salud del back: <http://localhost:3001/api/health/live> (el proceso atiende) y <http://localhost:3001/api/health/ready> (además llega a la base). Compose espera a que el back esté listo antes de levantar el front.
- Sin telemetría: Next y Prisma la tienen apagada, y el front no carga nada de dominios externos. El único pedido que sale de tu máquina es del back al proveedor de LLM que configures en Cuenta › LLM; sin configurar uno, no sale ninguno. Para conectar ChatGPT, además, tu navegador abre la página de OpenAI.

## Configurar el LLM

Es opcional: sin LLM funciona todo lo que no usa IA. Hay dos formas de conectarlo, y se usa una sola a la vez. Al cambiar, la anterior sigue andando hasta que guardás un modelo con la nueva y la prueba sale bien.

**Con tu plan de ChatGPT** (Plus o Pro), sin API key. Lo que pide Apply Lane cuenta para el límite de uso de tu plan.

1. En Cuenta › LLM, tocá «Continuar con ChatGPT». Se abre la página de OpenAI: entrá con tu cuenta y aceptá que Apply Lane use tu plan.
2. De vuelta en la app, elegí un modelo y tocá «Guardar modelo».

OpenAI vuelve siempre a `http://127.0.0.1:<WEB_PORT>/auth/chatgpt/callback`, así que el navegador tiene que estar en la misma máquina que la app. De ahí la app sigue en `http://localhost:<WEB_PORT>`. Cambiar `WEB_PORT` no pide configurar nada. Por ahora es para el uso propio del equipo: antes de abrir la app a otras personas hay que confirmar con OpenAI que Apply Lane califica ([ADR-0008](docs/adr/0008-interfaz-del-llm.md)).

**Con una API key de Claude:**

1. Creá una API key en la [consola de Claude](https://platform.claude.com/settings/keys). Se paga por uso y va aparte de un plan Pro o Max.
2. En Cuenta › LLM, pegala y tocá «Probar conexión»: aparecen los modelos de tu cuenta.
3. Elegí un modelo y tocá «Guardar».

**Modelo sugerido: Claude Sonnet 5.5.** En las pruebas del equipo fue el más rápido en el análisis, no sobreestimó la cobertura de la oferta como Haiku y cuesta la mitad que Opus ([nota de S5, §16](docs/research/2026-12-02-s5-interfaz-del-llm.md#16-recomendación-primer-y-segundo-proveedor)). La app no preselecciona ninguno.

## Tus datos

Todo lo que cargás vive en PostgreSQL, en el volumen de Docker `db-data` (`apply-lane_db-data`). Sobrevive a `docker compose down`, a reconstruir las imágenes y a reiniciar la máquina. Lo borran `docker compose down -v`, borrar el volumen a mano (Docker Desktop, `docker volume rm`, `docker system prune --volumes`), y una migración que sale mal puede dañarlos.

La credencial del LLM (la API key o la sesión de ChatGPT) se guarda cifrada en la base. La clave que la descifra está aparte, en el volumen `backend-secrets`, que solo monta el back: un respaldo de la base no la incluye. Si se pierde ese volumen (`down -v` también lo borra) o restaurás un respaldo en otra máquina, hay que cargar la API key de nuevo o volver a conectar ChatGPT; el resto de los datos no cambia.

**Respaldá antes de actualizar la app** (un `git pull` puede traer migraciones) y antes de cualquier `down -v`. Con la base levantada:

```bash
npm run db:backup
```

Guarda `backups/apply-lane-<fecha>.dump`. Git ignora `backups/`, y si borrás el clon se van con él: copiá los que quieras guardar a otro lado.

Para restaurar, también con la base levantada:

```bash
npm run db:restore -- backups/apply-lane-<fecha>.dump
```

Reemplaza todos los datos actuales por los del respaldo, así que antes de tocar nada pide escribir `si` (`--yes` saltea la pregunta, para usarlo sin terminal). Si el back está corriendo, lo frena mientras restaura y lo vuelve a arrancar. Si la restauración falla (por ejemplo, un archivo cortado), la base queda como estaba. Un respaldo de una versión anterior de la app se restaura igual: al arrancar, el back aplica las migraciones que le falten.

Sin Node, lo mismo es `sh scripts/db-backup.sh` y `sh scripts/db-restore.sh <archivo>`. Los dos usan el proyecto de Compose `apply-lane`, o el de `COMPOSE_PROJECT_NAME` si está definido.

## Estructura

`front/` y `back/` son dos proyectos independientes: cada uno tiene su `package.json`, su `package-lock.json`, su configuración de TypeScript y ESLint, y su Dockerfile. No comparten código.

Las dependencias se actualizan por PR: Dependabot ([`.github/dependabot.yml`](.github/dependabot.yml)) revisa los lunes las de npm, la imagen de Node de cada Dockerfile y las acciones de GitHub. Las menores y los parches llegan juntos en un PR por proyecto, y cada versión mayor en su propio PR. Prisma se queda en 7.x, y la versión mayor de Node, de PostgreSQL y de TypeScript se cambia a mano (TypeScript 7, cuando `typescript-eslint` lo soporte).

| Carpeta | Qué es |
|---|---|
| `back/` | Nest 12: todo el dominio, un módulo por área con reglas que verifica el lint ([ADR-0006](docs/adr/0006-modulos-del-back.md), [`back/AGENTS.md`](back/AGENTS.md)). Prisma 7 con PostgreSQL (esquema y migraciones en `back/prisma`). Documenta la API con Swagger y exporta `back/openapi.json`. |
| `front/` | Next 16 con Tailwind v4: solo interfaz. Los estilos usan solo los tokens de `front/src/styles/tokens.css`, copia de `docs/design/mocks/tokens.css` (`npm run tokens:sync`; la CI falla si difieren). Habla con el back desde el servidor (componentes de servidor), por la red interna de Compose; el navegador nunca llama al back. |

`pdf/` es un tercer proyecto, más chico: el servicio que convierte HTML en PDF ([ADR-0007](docs/adr/0007-pdf-y-vista-previa.md), [`pdf/AGENTS.md`](pdf/AGENTS.md)). No conoce el CV, y solo le habla `backend`.

### Cómo se conectan

El back define cada respuesta como un DTO de Nest con `@ApiProperty` (y valida las entradas con `class-validator`). Swagger arma con eso el documento OpenAPI, que se commitea como `back/openapi.json`. El front genera sus tipos desde ese archivo con `openapi-typescript` (`front/src/api/schema.d.ts`, también commiteado) y llama al back con `openapi-fetch`, que queda tipado por ruta: `api.GET('/api/account')`.

Cuando cambia algo de la API en el back:

```bash
npm run api:sync
```

Regenera `back/openapi.json` y `front/src/api/schema.d.ts`; si el cambio rompe al front, su chequeo de tipos lo marca. La CI falla si alguno de los dos archivos quedó desactualizado.

### Errores

Todo error de la API sale con la misma forma, «problem details» ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)) servido como `application/problem+json`:

```json
{ "status": 404, "code": "not_found", "title": "No encontrado", "detail": "El recurso pedido no existe." }
```

- El `code` es el contrato: estable y legible por máquina. La lista completa vive en `back/src/problem/problem-codes.ts` y cada ticket suma ahí los suyos. En el back se tira con `throw new ProblemException('not_found', 'El CV base no existe.')`; los errores de validación, los de Prisma y los inesperados los convierte un filtro global, sin detalles internos en la respuesta.
- Un error de validación (`validation_failed`) trae además `errors`, con un problema por campo. Un campo que el DTO no declara se rechaza con 400. El cuerpo de un pedido JSON tiene un tope de 1 MB.
- El front convierte el error en texto con una sola función, `describeError` (`front/src/api/problem.ts`), que elige el mensaje según el `code`. Después de sumar un `code` en el back y correr `npm run api:sync`, el chequeo de tipos del front falla hasta que se le escribe su texto.
- Una lectura que falla en una página termina en la página de error de la app (`front/app/error.tsx`), con la acción de reintentar; un error al guardar se muestra inline, junto a lo que falló (`InlineError`).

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

En la raíz, `npm run check` corre `npm run check` de `back/` y de `front/`: formato, chequeo de tipos, lint y tests (también se corren por separado con `npm run format:check`, `npm run typecheck`, `npm run lint` y `npm test` dentro de cada carpeta). Los tests del back usan un PostgreSQL real, en la base `applylane_test` del contenedor `db` (o la que diga `TEST_DATABASE_URL`). `npm run audit` (en la raíz o en cada carpeta) busca vulnerabilidades altas o críticas en las dependencias de producción; queda fuera de `check` porque necesita red y puede fallar por un aviso nuevo sin que cambie el código.

`pdf/` se chequea aparte, porque sus tests necesitan un Chrome propio: `npm ci`, `npm run browser` y `npm run check` dentro de `pdf/`.

### Formato

El código de `back/` y `front/` lo formatea Prettier, con una sola configuración para los dos (`.prettierrc.yaml` en la raíz). Lo que no se formatea está en `.prettierignore`: los archivos generados (`openapi.json`, `schema.d.ts`, el cliente de Prisma), la copia de `tokens.css`, los lockfiles y el Markdown. `.editorconfig` fija lo básico (UTF-8, LF, dos espacios) para cualquier editor.

```bash
npm run format
```

Formatea los dos proyectos; dentro de cada carpeta formatea solo esa. Si `npm run check` falla por formato, esto lo arregla. Conviene además el plugin de Prettier del editor con «format on save».

### CI

La CI de GitHub Actions (`.github/workflows/ci.yml`) corre en cada PR y en cada push a `main`:

| Job | Cuándo corre en un PR | Qué hace |
|---|---|---|
| Qué cambió | Siempre | Mira los archivos del PR y decide qué jobs corren. |
| Back | Cambió `back/`, `docs/design/mocks/tokens.css`, `.nvmrc` o el workflow | Tipos, Lint, Formato, Tests, `openapi.json` al día y `npm audit`, cada uno como paso aparte. |
| Front | Cambió `front/`, `back/openapi.json`, `back/test/fixtures/cv/`, `docs/design/mocks/tokens.css`, `.nvmrc` o el workflow | `schema.d.ts` y `tokens.css` al día, Tipos, Lint, Formato, Tests y `npm audit`. |
| Servicio pdf | Cambió `pdf/`, `.nvmrc` o el workflow | Tipos, Lint, Formato, Tests con Chrome real y `npm audit`. |
| Stack de producción | Cambió `back/`, `front/`, `pdf/`, `e2e/`, un `compose*.yaml`, `.nvmrc` o el workflow | Construye las tres imágenes de producción, levanta el stack, comprueba la red del servicio `pdf` y corre los recorridos de navegador. |
| Secretos en el diff | Siempre | Corre [gitleaks](https://github.com/gitleaks/gitleaks) sobre los commits del PR. |
| Resultado | Siempre | Falla si algún job falló o se canceló; pasa si los demás pasaron o se saltearon. Es el chequeo a mirar. |

En `main` corren todos menos el de secretos. Formato, Tipos, Lint y Tests son los scripts de `npm run check`. Corren aunque falle uno anterior, así el resumen del job muestra todos los rojos de una vez. Las acciones están fijadas por SHA, con el tag en un comentario.

Si gitleaks marca un secreto, no alcanza con borrarlo en otro commit: hay que sacarlo de la historia de la rama y rotarlo. Un falso positivo se ignora sumando su huella (*fingerprint*, sale en el log) a un `.gitleaksignore` en la raíz.

### Versiones fijadas a mano

- **`effect` en `back/`** (`overrides`): Prisma 7.10 fija `effect@3.20.0`, que tiene una vulnerabilidad alta ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)). El override lo sube a `^3.22.1`. Se saca cuando una versión de Prisma traiga la corregida.
- **`typescript` en `front/`** (`overrides`): back y front usan TypeScript 6.0. Next 16 lo soporta, pero `openapi-typescript` 7.13 declara `typescript@^5.x` como *peer* y sin el override `npm ci` falla. El override le pasa la versión del proyecto; se saca cuando `openapi-typescript` acepte TypeScript 6.

## Licencia

Todos los derechos reservados: el repo se puede leer, pero no usar, copiar ni redistribuir sin permiso escrito. Ver [`LICENSE`](LICENSE).
