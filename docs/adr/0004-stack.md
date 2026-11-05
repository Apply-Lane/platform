---
status: accepted
date: 2026-11-04
---

# Monorepo TypeScript con Next, Nest, Prisma y PostgreSQL en contenedores Docker

El MVP corre local (ADR-0003), pero el equipo quiere que esté pensado para desplegarse sin reescribirlo. Decidimos un monorepo en TypeScript con Next para el frontend (con Tailwind, según la [dirección de diseño](../design/direccion-de-diseno.md)), Nest para el backend y Prisma sobre PostgreSQL, todo en contenedores Docker con builds multi-stage y Docker Compose. Next solo hace interfaz. Todo el dominio vive en Nest: CVs, ofertas, análisis, sugerencias, versiones, postulaciones, la interfaz del LLM y la exportación a PDF. PostgreSQL se usa desde el día 1 porque Supabase, el destino que el equipo quiere evaluar para el despliegue, es PostgreSQL: llegado el caso, pasar de uno a otro es mover datos y cambiar la conexión, no migrar el esquema. Construimos propio, sin fork de Reactive Resume ([pregunta #29](../product/preguntas-abiertas.md)).

## Forma

- **Monorepo** con una app de frontend (Next), una de backend (Nest) y paquetes compartidos: el esquema del CV, el template del CV y la interfaz del LLM.
- **Contenedores en Compose**: `web` (Next), `api` (Nest), `db` (PostgreSQL) y `pdf` (navegador headless para renderizar el PDF). Cada imagen se construye multi-stage, con un target de desarrollo (hot reload) y uno de producción.
- **El esquema del CV es la fuente de verdad** (ADR-0001), definido una vez y compartido entre frontend, backend y salidas del LLM.
- **Vista previa y PDF salen del mismo template**: el frontend lo muestra en vivo y el contenedor `pdf` imprime ese mismo HTML.
- **Ollama corre en la máquina del usuario, no en un contenedor**: en macOS, Docker no le da acceso a la GPU. El backend lo alcanza por la red del host.
- **Cuenta**: todas las tablas llevan el dueño desde el día 1 (§5.8), aunque haya un solo usuario local y no haya login.

## Lo que este ADR no decide

Queda para los [spikes](../product/tickets/spikes.md), que se hacen antes de implementar. El contrato tipado entre Next y Nest y la forma del monorepo se resuelven en el primer ticket de implementación (el esqueleto), sin spike.

- Cómo se guarda el CV en PostgreSQL: un documento JSON validado o tablas por sección.
- Con qué se renderiza el PDF, y si cumple los chequeos de parseo de §5.3.
- Qué SDK implementa la interfaz del LLM y con qué proveedor se arranca.
- Si conviene un modelo propio (de pesos abiertos, ajustado o de análisis visual) y para qué tareas.
- Si se adopta Supabase, y para qué: solo como base de datos o también por su login y su almacenamiento.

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
