---
status: accepted
date: 2026-11-04
updated: 2026-11-05
---

# Monorepo TypeScript con Next, Nest, Prisma y PostgreSQL en contenedores Docker

El MVP corre local (ADR-0003), pero el equipo quiere que esté pensado para desplegarse sin reescribirlo. Decidimos un monorepo en TypeScript con Next para el frontend (con Tailwind, según la [dirección de diseño](../design/direccion-de-diseno.md)), Nest para el backend y Prisma sobre PostgreSQL, todo en contenedores Docker con builds multi-stage y Docker Compose. Next solo hace interfaz. Todo el dominio vive en Nest: CVs, ofertas, análisis, sugerencias, versiones, postulaciones, la interfaz del LLM y la exportación a PDF. PostgreSQL se usa desde el día 1 porque Supabase, el destino que el equipo quiere evaluar para el despliegue, es PostgreSQL: llegado el caso, pasar de uno a otro es mover datos y cambiar la conexión, no migrar el esquema. Construimos propio, sin fork de Reactive Resume ([pregunta #29](../product/preguntas-abiertas.md)).

## Actualización (2026-11-05): front y back independientes, sin paquetes compartidos

Al armar el esqueleto (T01, #17) el equipo eligió que `front/` (Next) y `back/` (Nest) sean dos proyectos independientes, como en otros proyectos del equipo, en lugar de un monorepo con paquetes compartidos. Cada uno tiene su `package.json` (npm, un lockfile por carpeta), su configuración y su Dockerfile, y no comparten código. Los contenedores se llaman `frontend`, `backend` y `db` (antes `web`, `api` y `db`). Donde este ADR dice otra cosa, manda esta actualización.

- **Contrato entre front y back:** el back describe la API con DTOs de Nest y Swagger y exporta `back/openapi.json`; el front genera sus tipos desde ese archivo (`openapi-typescript`) y llama con `openapi-fetch`. Así el front tiene tipos sin escribirlos a mano y sin importar código del back.
- **Esquema del CV:** sigue siendo la fuente de verdad (ADR-0001), pero se define una vez en el back; el front lo recibe tipado por el `openapi.json`. Lo mismo vale para el template del CV y la interfaz del LLM, que viven en el back.
- **Descartadas:** oRPC con un paquete `contracts` compartido (fue la primera versión del esqueleto: tipos de punta a punta sin generar código, pero acopla front y back a un paquete en común); tRPC (sin integración con Nest); axios con tipos a mano (los cambios del back rompen al front recién en ejecución).
- **Consecuencia:** cada cambio de la API pide regenerar `openapi.json` y los tipos del front (`npm run api:sync`); la CI falla si alguno quedó desactualizado.

## Forma

Lo vigente desde la actualización del 2026-11-05. La versión original está más abajo, en «Forma original (2026-11-04)».

- **Dos proyectos independientes en un mismo repo**: `front/` (Next) y `back/` (Nest y Prisma), cada uno con su `package.json`, su lockfile, su configuración y su Dockerfile. No comparten código: el front recibe los tipos de la API desde `back/openapi.json`.
- **Contenedores en Compose**: `frontend` (Next), `backend` (Nest) y `db` (PostgreSQL). El contenedor `pdf` (navegador headless que imprime el PDF, [ADR-0007](0007-pdf-y-vista-previa.md)) se suma con la exportación a PDF. Cada imagen se construye multi-stage, con un target de desarrollo (hot reload) y uno de producción.
- **El esquema del CV es la fuente de verdad** (ADR-0001), definido una vez en el back ([ADR-0005](0005-cv-como-documento.md)); el front lo recibe por `openapi.json` y las salidas del LLM se validan contra él.
- **Vista previa y PDF salen del mismo HTML**: el back lo genera, el front lo muestra en vivo y el contenedor `pdf` lo imprime (ADR-0007).
- **Ollama corre en la máquina del usuario, no en un contenedor**: en macOS, Docker no le da acceso a la GPU. El backend lo alcanza por la red del host.
- **Cuenta**: todas las tablas llevan el dueño desde el día 1 (§5.8), aunque haya un solo usuario local y no haya login.

## Lo que este ADR no decide

Queda para los [spikes](https://github.com/Apply-Lane/platform/issues?q=is%3Aissue+label%3Aspike), que se hacen antes de implementar. El contrato tipado entre Next y Nest y la forma del monorepo se resuelven en el primer ticket de implementación (el esqueleto), sin spike.

- Cómo se guarda el CV en PostgreSQL: un documento JSON validado o tablas por sección. Resuelto en el [ADR-0005](0005-cv-como-documento.md).
- Con qué se renderiza el PDF, y si cumple los chequeos de parseo de §5.3. Resuelto en el [ADR-0007](0007-pdf-y-vista-previa.md).
- Qué SDK implementa la interfaz del LLM y con qué proveedor se arranca.
- Si conviene un modelo propio (de pesos abiertos, ajustado o de análisis visual) y para qué tareas.
- Si se adopta Supabase, y para qué: solo como base de datos o también por su login y su almacenamiento.

## Forma original (2026-11-04)

Reemplazada por la sección «Forma». Se deja como historia de la decisión.

- **Monorepo** con una app de frontend (Next), una de backend (Nest) y paquetes compartidos: el esquema del CV, el template del CV y la interfaz del LLM.
- **Contenedores en Compose**: `web` (Next), `api` (Nest), `db` (PostgreSQL) y `pdf` (navegador headless para renderizar el PDF). Cada imagen se construye multi-stage, con un target de desarrollo (hot reload) y uno de producción.
- **El esquema del CV es la fuente de verdad** (ADR-0001), definido una vez y compartido entre frontend, backend y salidas del LLM.
- **Vista previa y PDF salen del mismo template**: el frontend lo muestra en vivo y el contenedor `pdf` imprime ese mismo HTML.
- **Ollama corre en la máquina del usuario, no en un contenedor**: en macOS, Docker no le da acceso a la GPU. El backend lo alcanza por la red del host.
- **Cuenta**: todas las tablas llevan el dueño desde el día 1 (§5.8), aunque haya un solo usuario local y no haya login.

## Opciones consideradas

- **Solo Next** (server actions y route handlers, sin Nest): menos piezas y llegada más rápida a la etapa 1, pero el dominio queda mezclado con la interfaz y separar un backend después cuesta más. Rechazada.
- **Supabase local desde el día 1**: deja hecha la evaluación, pero suma unos diez contenedores a un MVP sin login y obliga a resolver de entrada cómo convive Prisma con la seguridad por fila de Supabase. Rechazada para el MVP; se evalúa en un spike.
- **SQLite**: más liviano para correr local, pero obliga a migrar el esquema al desplegar. Rechazada.
- **App de escritorio (Tauri)** y **Python con FastAPI**: la primera suma Rust y complica el despliegue; la segunda, dos lenguajes y el esquema duplicado. Rechazadas.

## Consecuencias

- Correr la app requiere Docker. Es el único requisito para el usuario del MVP, que es el propio equipo.
- Los datos siguen en la máquina del usuario: PostgreSQL corre en un contenedor local. Usar Supabase en la nube rompería la regla de privacidad del MVP (§5.8, ADR-0003) y requiere una decisión explícita antes.
- La imagen con el navegador headless es pesada (del orden de 1 GB); por eso va en su propio contenedor.
- Un contenedor en otro lenguaje es posible si un problema lo justifica (por ejemplo, extraer CVs de PDF o DOCX en la etapa 4), no por defecto.
