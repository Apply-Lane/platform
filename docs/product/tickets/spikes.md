# Spikes antes de implementar

| | |
|---|---|
| **Estado** | Borrador para revisar en equipo. Se publican como issues de GitHub, sub-issues de #2, después del merge. |
| **Fecha** | 2026-11-04 |
| **Origen** | Lo que el [ADR-0004](../../adr/0004-stack.md) deja sin decidir, y los riesgos de las [funcionalidades por etapa](../features/README.md). |

Un spike responde una pregunta con evidencia antes de construir. No entrega funcionalidad: entrega una respuesta escrita y, cuando corresponde, un prototipo descartable. Cada spike tiene un tiempo máximo; si se agota sin respuesta, se escribe lo que se aprendió y el equipo decide si sigue.

## Resumen

| # | Spike | Bloquea | Bloqueado por | Tiempo |
|---|---|---|---|---|
| S1 | Esqueleto del monorepo en Docker | Toda la etapa 1 | — | 2 días |
| S2 | Cómo se guarda el CV | Etapa 1 | — | 2 días |
| S3 | Vista previa y PDF desde el mismo template | Exportación a PDF (etapa 1) | S1, S2 | 2 días |
| S4 | Deshacer y rehacer en el editor | Editor de contenido (etapa 1) | S2 | 1 día |
| S5 | Interfaz del LLM y primer proveedor | Etapa 2 | S1 | 2 días |
| S6 | Calidad del análisis y de las sugerencias | Análisis y sugerencias (etapa 2) | S2, S5 | 3 días |
| S7 | Importar un CV desde PDF o DOCX | Importación (etapa 4) | S2, S5 | 2 días |
| S8 | Traer una oferta desde su URL | URL de oferta (etapa 4) | — | 1 día |
| S9 | Supabase como destino del despliegue | Despliegue post-MVP | S1 | 2 días |

S1 y S2 arrancan ya y en paralelo. S8 y S9 no bloquean el MVP: se pueden hacer en cualquier momento, cuando haya alguien libre.

Cada spike deja su resultado en `docs/research/` (una nota con fuentes, como las que ya hay). Si la respuesta es una decisión difícil de revertir, además se escribe un ADR. El prototipo, si hay, no se mergea como código de producto.

---

## S1: Esqueleto del monorepo en Docker

**Label:** `ready-for-human`

### Parent

#2

### Pregunta

¿Cómo se arma el monorepo (Next, Nest, paquetes compartidos) en Docker Compose para que el desarrollo diario sea cómodo en macOS y el mismo build sirva para desplegar?

### Por qué importa

Es la base de todo lo demás. Si el hot reload dentro de Docker es lento o frágil, el equipo va a trabajar fuera de los contenedores y el «pensado para desplegar» se pierde.

### Qué hay que averiguar

- Gestor de paquetes y orquestador de tareas del monorepo, y cómo se comparten paquetes entre Next y Nest.
- Dockerfiles multi-stage: target de desarrollo con hot reload y de producción liviano, con caché de dependencias.
- Rendimiento del hot reload con volúmenes montados en macOS; alternativas si es lento (por ejemplo, sincronización de archivos de Compose).
- Cómo se tipa el contrato entre Next y Nest sin escribir los tipos dos veces: contrato compartido con validación, cliente generado desde OpenAPI, u otra opción.
- Prisma con PostgreSQL en el contenedor `db`: migraciones en desarrollo y al arrancar en producción.
- Cómo alcanza el backend a un Ollama corriendo en la máquina del usuario.

### Criterios de aceptación

- [ ] Con un solo comando se levantan `web`, `api` y `db`; la página de Next muestra un dato que viene de Nest, leído de PostgreSQL con Prisma.
- [ ] Cambiar un archivo en Next o en Nest se refleja sin reconstruir la imagen, en menos de unos segundos en macOS.
- [ ] Un tipo de un paquete compartido se usa en Next y en Nest; romperlo hace fallar el chequeo de tipos de los dos.
- [ ] Las imágenes de producción se construyen con el mismo Dockerfile y arrancan sin dependencias de desarrollo.
- [ ] Nota en `docs/research/` con las opciones evaluadas y lo elegido, incluido el contrato entre Next y Nest.

### Blocked by

None (can start immediately).

---

## S2: Cómo se guarda el CV

**Label:** `ready-for-human`

### Parent

#2

### Pregunta

¿El CV se guarda en PostgreSQL como un documento JSON validado por un esquema compartido, o como tablas por sección con Prisma?

### Por qué importa

El ADR-0001 dice que el esquema del CV es la pieza más estable del sistema y que cambiarlo implica migrar los CVs guardados. Todo depende de él: el editor, las sugerencias que apuntan a un elemento, las versiones de CV, el CV enviado inmutable y el respaldo.

### Qué hay que averiguar

- Modelar un CV completo (todas las secciones del ADR-0001 y una sección genérica para las que aparezcan) con las dos opciones.
- Cómo tiene cada elemento del CV una identidad estable para que una sugerencia apunte a él (por ejemplo, el tercer bullet de un puesto) y siga apuntando aunque se reordene.
- Cómo se copia una versión de un CV base y cómo se congela el CV enviado (ADR-0002) en cada opción.
- Cómo se migra un CV guardado cuando cambia el esquema.
- Cómo tipa Prisma un campo JSON y cómo se valida al leer y al escribir.
- Referencias: JSON Resume y el esquema de Reactive Resume (`ResumeData`), solo como ideas.

### Criterios de aceptación

- [ ] Esquema del CV en un paquete compartido, con un CV de ejemplo real del equipo en español y otro en inglés que lo validan.
- [ ] Prototipo de las dos opciones con: crear CV base, editar un elemento, derivar una versión, congelar un CV enviado.
- [ ] Comparación escrita: facilidad de migrar, consultas que necesitan las métricas, peso de cada opción.
- [ ] Decisión registrada como ADR-0005.

### Blocked by

None (can start immediately).

---

## S3: Vista previa y PDF desde el mismo template

**Label:** `ready-for-human`

### Parent

#2

### Pregunta

¿Renderizar el template HTML con un navegador headless en el contenedor `pdf` da un PDF que cumple los chequeos de parseo de §5.3 y se ve igual que la vista previa?

### Por qué importa

El PDF es lo que el usuario envía. Si un ATS no lo lee bien, el producto lo perjudica. Y si la vista previa y el PDF difieren, el editor miente.

### Qué hay que averiguar

- Generar el PDF desde el template compartido con un navegador headless; tiempo por exportación y peso de la imagen.
- Que el PDF tenga capa de texto, una columna, contacto en el cuerpo y pese menos de 2,5 MB, con la tipografía embebida.
- Que el texto extraído del PDF salga en el orden correcto (probar con al menos dos extractores de texto).
- Alternativas si falla o es muy pesado: una librería que genere PDF desde componentes, o Typst.
- Saltos de página: que un puesto no quede cortado de forma fea.

### Criterios de aceptación

- [ ] Un CV de ejemplo de S2 exportado a PDF desde el contenedor `pdf`, comparado lado a lado con la vista previa.
- [ ] Informe del chequeo de parseo de §5.3 sobre ese PDF: cada punto con su resultado.
- [ ] Tiempo de exportación y tamaño de la imagen medidos.
- [ ] Nota en `docs/research/` con lo elegido.

### Blocked by

- S1
- S2

---

## S4: Deshacer y rehacer en el editor

**Label:** `ready-for-agent`

### Parent

#2

### Pregunta

¿Cómo se implementa deshacer y rehacer en el editor de contenido de forma que conviva con el guardado automático y, desde la etapa 2, con aceptar sugerencias?

### Por qué importa

Lo pide la etapa 1. Si el historial se arma mal, deshacer puede pisar el guardado automático o dejar una sugerencia aceptada en un estado incoherente.

### Qué hay que averiguar

- Historial de comandos o de estados completos del CV; costo de cada uno con un CV grande.
- Cómo agrupar el tipeo de corrido en un solo paso.
- Cómo se integra con el estado del formulario en Next y con el guardado automático hacia Nest.
- Cómo deshacer una sugerencia aceptada (la propuesta de la etapa 2 es volverla a pendiente).

### Criterios de aceptación

- [ ] Prototipo del editor con dos secciones donde deshacer y rehacer cubren editar, agregar, borrar y reordenar elementos.
- [ ] El tipeo de corrido se deshace en un paso.
- [ ] Después de deshacer y esperar el guardado automático, recargar muestra el estado deshecho.
- [ ] Nota en `docs/research/` con el enfoque elegido.

### Blocked by

- S2

---

## S5: Interfaz del LLM y primer proveedor

**Label:** `ready-for-human`

### Parent

#2

### Pregunta

¿Qué SDK implementa la interfaz única del LLM (ADR-0003) en Nest, de forma que Claude, OpenAI y Ollama devuelvan respuestas estructuradas que validan contra el mismo esquema? ¿Con qué proveedor arrancamos?

### Por qué importa

El análisis, las sugerencias, la extracción de la oferta y la importación de CV dependen de respuestas estructuradas. Si un proveedor no las devuelve bien, el ADR-0003 no se cumple.

### Qué hay que averiguar

- SDKs que abstraen proveedores y soportan salida estructurada validada por esquema; elegir uno o escribir la interfaz propia sobre los SDK oficiales.
- Con la misma tarea (extraer empresa, puesto y fecha de publicación de una oferta), comparar Claude, OpenAI y un modelo de Ollama corriendo en el host: validez del JSON, latencia, costo por llamada.
- Cómo se guarda la API key en la máquina del usuario y cómo se prueba la conexión.
- Qué features exclusivas de un proveedor hay que evitar.

### Criterios de aceptación

- [ ] Prototipo en Nest con la interfaz y al menos dos proveedores intercambiables por configuración, sin tocar el código que llama.
- [ ] Tabla comparativa con 10 ofertas reales (español e inglés): campos correctos, JSON válido, latencia y costo por proveedor.
- [ ] Recomendación del primer proveedor y del segundo.
- [ ] Nota en `docs/research/`.

### Blocked by

- S1

---

## S6: Calidad del análisis y de las sugerencias

**Label:** `ready-for-human`

### Parent

#2

### Pregunta

¿Puede el LLM extraer requisitos y palabras clave de una oferta, mapearlos a elementos del CV con evidencia y proponer sugerencias por elemento sin inventar nada, con calidad suficiente para el equipo?

### Por qué importa

Es el núcleo del producto y su anti-objetivo principal: que la IA invente experiencia. Conviene saber antes de construir las pantallas si la calidad alcanza y qué hay que cuidar en los prompts.

### Qué hay que averiguar

- Prompts para extraer requisitos (básicos y preferidos), palabras clave y preguntas eliminatorias de la oferta.
- Prompt para sugerencias que apunten al id de un elemento del CV y solo reformulen, reordenen, resuman o enfaticen.
- Cómo detectar automáticamente una sugerencia que agrega algo que no está en el CV (por ejemplo, una skill o un número nuevo).
- Separar lo que se calcula sin LLM (chequeos de estructura, años, brechas) de lo que necesita LLM.

### Criterios de aceptación

- [ ] Conjunto de prueba: los CVs reales del equipo contra al menos 10 ofertas reales, en español e inglés.
- [ ] Para cada par, el equipo marca requisitos bien y mal mapeados, y sugerencias útiles, inútiles o inventadas.
- [ ] Cero sugerencias inventadas en el conjunto de prueba, o una lista de los casos y cómo los evita el prompt o un chequeo.
- [ ] El conjunto de prueba queda guardado para repetirlo cuando cambien los prompts o el proveedor.
- [ ] Nota en `docs/research/` con los resultados.

### Blocked by

- S2
- S5

---

## S7: Importar un CV desde PDF o DOCX

**Label:** `ready-for-agent`

### Parent

#2

### Pregunta

¿Cómo se extrae el texto de un CV en PDF o DOCX y se pasa a la estructura tipada con el LLM, y alcanza con librerías de Node o conviene un contenedor en Python?

### Por qué importa

Es la funcionalidad que evita tipear todo el CV en el primer uso (anti-objetivo 5). Es el único caso que el equipo ya identificó donde otro lenguaje podría justificarse.

### Qué hay que averiguar

- Extracción de texto de PDF con capa de texto y de DOCX, en Node y en Python, sobre CVs reales con dos columnas, tablas y otros formatos difíciles.
- Cómo detectar un PDF sin capa de texto para rechazarlo con un mensaje claro.
- Calidad de la estructura que devuelve el LLM con el esquema de S2, y que no complete campos que el documento no tiene.

### Criterios de aceptación

- [ ] Al menos 6 CVs reales (incluidos los del equipo) importados con cada opción evaluada, con los errores anotados.
- [ ] Recomendación: Node o un contenedor aparte, con la razón.
- [ ] Nota en `docs/research/`.

### Blocked by

- S2
- S5

---

## S8: Traer una oferta desde su URL

**Label:** `ready-for-agent`

### Parent

#2

### Pregunta

¿De qué sitios de ofertas se puede traer el texto con un pedido simple, de cuáles hace falta un navegador headless y de cuáles no se puede o no se debe?

### Por qué importa

El alcance lo define como atajo sin garantías (§5.2). El spike dice si vale la pena construirlo y para qué sitios.

### Qué hay que averiguar

- Probar con ofertas reales de LinkedIn, Computrabajo, Bumeran, Get on Board, y de páginas de ATS (Greenhouse, Lever, Workable, Ashby, Workday).
- Qué sitios exponen la oferta en datos estructurados en la página.
- Qué permiten los términos de uso de cada sitio.

### Criterios de aceptación

- [ ] Tabla por sitio: funciona con pedido simple, con navegador headless, o no funciona; y qué dicen sus términos.
- [ ] Recomendación: construirlo o no, y para qué sitios.
- [ ] Nota en `docs/research/` con fuentes.

### Blocked by

None (can start immediately).

---

## S9: Supabase como destino del despliegue

**Label:** `ready-for-human`

### Parent

#2

### Pregunta

¿Conviene usar Supabase para el despliegue multiusuario (post-MVP), y para qué: solo como PostgreSQL gestionado, o también por su login y su almacenamiento de archivos?

### Por qué importa

El ADR-0004 eligió PostgreSQL para dejar la puerta abierta. Antes de desplegar hay que saber qué cambia, qué cuesta y qué implica para la privacidad.

### Qué hay que averiguar

- Prisma contra Supabase: conexión directa y por el pooler, migraciones, límites de conexiones.
- Seguridad por fila de Supabase frente a acceder solo desde Nest con Prisma, que se saltea esas políticas.
- Supabase local con su CLI (corre en Docker) frente a PostgreSQL pelado.
- Login con Google y GitHub (post-MVP §8) con Supabase frente a hacerlo en Nest.
- Planes, límites y costos; dónde quedan los datos y qué implica para la política de datos.
- Qué tan fácil es salir de Supabase si no conviene.

### Criterios de aceptación

- [ ] Prototipo: el esqueleto de S1 apuntando a un proyecto de Supabase, con las migraciones de Prisma aplicadas.
- [ ] Comparación escrita: solo base de datos, base de datos con login, o no usarlo.
- [ ] Si se adopta, ADR que lo registre.
- [ ] Nota en `docs/research/` con fuentes.

### Blocked by

- S1
