# S9: traer una oferta desde su URL

Fecha de investigación: 2026-12-02. Spike [S9, issue #15](https://github.com/Apply-Lane/platform/issues/15), que bloquea a [T25 (#41)](https://github.com/Apply-Lane/platform/issues/41). Alcance: de qué sitios de ofertas se puede traer el texto con un pedido simple, de cuáles hace falta un navegador headless y de cuáles no se puede o no se debe; qué dicen sus términos y su robots.txt; qué APIs oficiales hay; cómo se evitan los pedidos a direcciones internas; si es compatible con la regla de privacidad del [alcance §5.8](../product/alcance-mvp.md#58-cuenta-y-datos), y si el headless puede vivir en el contenedor `pdf` del [ADR-0007](../adr/0007-pdf-y-vista-previa.md). Sitios: LinkedIn, Computrabajo, Bumeran, ZonaJobs, Get on Board, Greenhouse, Lever, Ashby, Workable, Workday e Indeed. Se probó con una oferta real y vigente por sitio, con pocos pedidos por sitio, y se leyeron documentación oficial, términos y robots.txt. A LinkedIn no se le hizo ningún pedido a páginas de ofertas, y a Indeed tampoco, porque su robots.txt lo prohíbe. Las citas `[n]` remiten a las fuentes del final, todas consultadas el 2026-12-02; «prueba propia» remite a §2. Lo que no pude verificar contra una fuente primaria está marcado como **sin verificar**. La recomendación es una hipótesis para el equipo, no una decisión.

## 1. Resumen en 5 líneas

1. De los nueve sitios probados, seis entregan la oferta con un GET simple, sin cookies ni JavaScript: Computrabajo, Lever, Ashby y Workday en JSON-LD `schema.org/JobPosting`, Get on Board en Microdata y Greenhouse como texto en el HTML y en su API pública. Workable solo con headless, y Bumeran y ZonaJobs ni así: Cloudflare le respondió 403 al Chrome headless (§2, §3).
2. Lo que define la lista son los términos, no la técnica. LinkedIn, Indeed, Computrabajo y Bumeran/ZonaJobs prohíben el acceso automatizado. Los boards de Greenhouse, Lever, Ashby y Workable no tienen términos para visitantes, y Lever escribe que sus ofertas publicadas pueden ser scrapeadas. Get on Board licencia su API pública con condiciones (§3, §4).
3. Recomendación, a decidir por el equipo: construirlo sin headless y solo para Greenhouse, Lever y Ashby; Get on Board y Workday, si el equipo acepta las condiciones que se detallan; el resto cae a pegar texto. Los grandes portales generalistas de Argentina quedan afuera, así que el atajo sirve sobre todo para ofertas de empresas tech que publican en un ATS (§5).
4. Para no pedir a direcciones internas: lista cerrada de hosts, IP resuelta validada en el momento de conectar, redirecciones manuales revalidadas, solo `https` al 443, tiempo y tamaño máximos, solo HTML y sin cookies. La lista sola no alcanza: un nombre permitido puede resolver a una IP interna, y la prueba propia mostró que el `lookup` de Node no se llama para IPs literales (§6).
5. §5.8 necesita una excepción explícita (redacción en §7); el sitio ve la IP pública del usuario, como en cualquier visita. Sin headless el contenedor `pdf` queda como lo dejó el ADR-0007 y no hace falta un ADR nuevo; si el equipo quisiera headless, sí, porque cambia su decisión 3 (§8, §9).

## 2. Cómo se probó

- **Pedido simple:** `curl` con `--proto '=https'`, hasta 5 redirecciones, 20 s y 5 MB como máximo, sin cookies, `Accept: text/html` y un User-Agent honesto y genérico (`Mozilla/5.0 (compatible; job-posting-fetch-test/0.1)`). Sobre el HTML se contó el texto visible (sin `script`, `style` ni `template`), los bloques `application/ld+json` con `JobPosting` y sus campos, y la Microdata `schema.org/JobPosting`.
- **Headless:** `puppeteer-core` 25.18.1 con el Google Chrome instalado en la Mac, en modo headless, con un perfil nuevo y vacío por corrida y el User-Agent por defecto (que dice `HeadlessChrome`). Espera `networkidle2` y mide el texto visible, el JSON-LD y a qué hosts pidió la página. No se cambió el User-Agent ni se usó nada para esquivar detección de bots: esquivarla contradice los mismos términos que se estaban leyendo.
- **APIs:** un pedido por endpoint, con el mismo User-Agent.
- Una oferta por sitio, un solo día y una sola IP residencial de Argentina. Las decisiones de Cloudflare pueden variar por IP y momento (ver §11).
- El prototipo (los scripts de `curl`, el analizador del HTML y el de headless) quedó fuera del repo, en el scratchpad de la sesión. §10 dice cómo reproducirlo.

## 3. Tabla por sitio

| Sitio | Pedido simple / headless / no se puede | Datos estructurados | API oficial | Términos y robots.txt | Fuentes |
|---|---|---|---|---|---|
| LinkedIn | **No se debe.** No se probó, por pedido del spike y por sus términos. | No verificado. | La Job Posting API es para *publicar* ofertas, solo para partners aprobados, y no acepta partners nuevos. No encontré una API que deje leer ofertas a terceros. | Términos: el contrato aplica a «Members and Visitors» (§1.2), y §8.2 prohíbe «Use bots or other unauthorized automated methods to access the Services» y el scraping. Crawling Terms: «Automated Crawling & Indexing without the express permission of LinkedIn is strictly prohibited». robots.txt: `User-agent: *` / `Disallow: /`, con un aviso de que el acceso automatizado sin permiso está prohibido. | [1][2][3][4] |
| Indeed | **No se debe.** No se probó: robots.txt prohíbe `/viewjob` a todo agente. | No verificado. | No revisada (fuera de alcance). | Términos (§21, «Reglas del Sitio»): prohíben usar sistemas automatizados «de forma masiva o de otro modo» sin permiso escrito, y solo dan permiso para rastrear «como se describe en nuestro archivo robots.txt». §22 mantiene esas prohibiciones para agentes de IA de terceros. | [25][26] |
| Computrabajo (AR) | **Pedido simple, pero no se debe.** 200, 175 KB, sin redirecciones, 1,0 s. | JSON-LD completo: `title`, `description` (3.141 caracteres), `hiringOrganization`, `datePosted`, `validThrough`, `baseSalary`, `employmentType`, `jobLocation`. | No encontrada. | Aviso legal (actualizado el 14-10-2026): «No utilizar mecanismos, software o scripts en relación con la utilización del Sitio Web», y prohíbe copiar contenido con robots o crawlers. robots.txt no bloquea la página de una oferta (sí `/Ajax/`, `/_services/` y filtros de búsqueda). | [5][6] |
| Bumeran | **No se puede ni se debe.** El pedido simple da 200 con una SPA vacía: 63 KB, 9 caracteres visibles, sin JSON-LD, detrás de Cloudflare. Con headless: **403 de Cloudflare** («Sorry, you have been blocked»). | Ninguno en el HTML servido. | No encontrada. | Términos (2-12-2022) §1.5.1: prohíben usar «cualquier máquina, software, herramienta, agente u otro mecanismo para navegar o buscar» que no sea de Bumeran. robots.txt no bloquea `/empleos/`. | [7][8] |
| ZonaJobs | **Igual que Bumeran:** SPA vacía con el pedido simple y 403 de Cloudflare con headless. Misma empresa: los dos términos definen al titular como BUMERAN.COM ARGENTINA S.A. (§12.1). | Ninguno. | No encontrada. | Mismo §1.5.1 (términos del 12-5-2023). Mismo robots.txt que Bumeran. | [9][10] |
| Get on Board | **Pedido simple.** 200 tras una redirección a `/jobs/{categoría}/{slug}`, 199 KB, 3,0 s. El texto de la oferta está en el HTML. | Microdata `JobPosting` (`title`, `description`, `hiringOrganization`, `datePosted`, `employmentType`…); sin JSON-LD. | API pública sin key: búsqueda, ofertas por categoría y por empresa. Leer una oferta por id (`GET /api/v0/jobs/{id}`) pide credencial: dio 401. | Términos v1.3 (20-11-2026), §7.1: licencia para usar la API pública «without registering or asking GoB for permission», con condiciones (a) a (j). Entre ellas: citar a Get on Board con link, mostrar la oferta «without changes», refrescarla cada 24 h y sacar la que deja de publicarse. El HTML no está cubierto por esa sección. robots.txt: `Allow: /`, con `Content-Signal: search=yes,ai-train=no,use=reference`; no declara `ai-input`. | [11][12][13] |
| Greenhouse | **Pedido simple.** Página: 200, 91 KB, texto en el HTML (render del servidor). La URL vieja `boards.greenhouse.io` redirige a `job-boards.greenhouse.io`. Una oferta inexistente redirige a `/{board}?error=true` y responde **200**: un falso éxito que hay que detectar. | Sin JSON-LD ni Microdata en la página. La API devuelve `title`, `company_name`, `location`, `first_published`, `updated_at` y `content` (HTML escapado). | **Sí, sin auth:** `GET boards-api.greenhouse.io/v1/boards/{board}/jobs/{id}` (17 KB; 404 si no existe). La documentación avisa que puede limitar la tasa de pedidos. | Los boards no enlazan términos para visitantes. La prohibición de medios automatizados está en el acuerdo de My Greenhouse, que es para cuentas de candidatos. robots.txt solo bloquea `/embed/`. | [14][15][16] |
| Lever | **Pedido simple.** 200, 727 KB, 2,2 s; texto en el HTML. Una oferta inexistente da 404. | JSON-LD: `title`, `description` (5.424 caracteres), `hiringOrganization`, `datePosted`, `employmentType`, `jobLocation`; sin `validThrough`. | **Sí, sin key:** `GET api.lever.co/v0/postings/{site}/{id}` (12 KB), y `api.eu.lever.co` para la región EU. | El README de la API: «These jobs may be scraped by third parties.» Los términos son para clientes y no hablan de bots. robots.txt: `Allow: /`, `Crawl-delay: 1`, `Content-Signal: search=yes,ai-train=no,use=reference`. | [17][18][19] |
| Ashby | **Pedido simple.** 200, 70 KB, sin texto visible (es una SPA), pero con JSON-LD completo en el HTML servido. Una oferta inexistente da 404. | JSON-LD: `title`, `description` (11.652 caracteres), `hiringOrganization`, `datePosted`, `baseSalary`, `employmentType`, `jobLocation`. | Sí, sin auth, pero solo devuelve el board entero: para OpenAI fueron **14 MB**. No documenta un endpoint por oferta, así que no sirve para este caso. | Los boards solo enlazan privacidad y seguridad; los términos son para clientes y no hablan de bots. robots.txt bloquea `/api/`, `/b/` y `/meeting/`, no las ofertas. | [20][21][22] |
| Workable | **Solo headless.** El pedido simple da 200 con una SPA vacía (7,8 KB, sin texto ni JSON-LD; `og:description` es la de la empresa, no la oferta). Con headless: 200, 5.740 caracteres, 2,0 s, y la página hizo unos 50 pedidos a 4 hosts (dos CDN de CloudFront y S3). | JSON-LD, pero lo inserta el JavaScript. | No encontré una pública documentada. Hay endpoints JSON sin key (`apply.workable.com/api/v1/widget/accounts/{cuenta}?details=true` y `/api/v2/accounts/{cuenta}/jobs/{código}`) que respondieron 200, pero solo están documentados por terceros. | `apply.workable.com` no enlaza términos para visitantes, y los términos de `jobs.workable.com` no hablan de bots. robots.txt: `Content-Signal: search=yes, ai-input=yes, ai-train=no` y nada bloqueado. | [23][24] |
| Workday | **Pedido simple.** 200, 14 KB, sin texto visible (SPA), pero con JSON-LD en el HTML servido. | JSON-LD: `title`, `description` (3.062 caracteres), `hiringOrganization` (trae la entidad legal, «2100 NVIDIA USA»), `datePosted`, `employmentType`, `jobLocation`. | No pública. El endpoint JSON que usa la página (`/wday/cxs/{tenant}/{sitio}/job/…`) respondió sin auth, pero no está documentado: no usarlo. | Los términos de workday.com (13-8-2026) prohíben «data mining, robots or similar data gathering or extraction methods» y las apps que interactúen con sus sitios sin consentimiento escrito. **Sin verificar** si alcanzan a `*.myworkdayjobs.com`: la página del tenant no los enlaza. robots.txt del tenant: `Allow: /{sitio}/`. | [27][28] |

Lo que sale de la tabla:

- **robots.txt no es lo mismo que los términos.** robots.txt es para crawlers y sus reglas «are not a form of access authorization» [29]. Un pedido por URL que dispara el usuario no es un crawl, pero Indeed y Workday atan sus términos a robots.txt [26][28]. Por eso la tabla los separa y la recomendación se apoya en los términos.
- **`Content-Signal`** es una declaración de preferencias que Cloudflare agrega al robots.txt. Workable dice `ai-input=yes`: pasar el contenido a un modelo, que es lo que hace el análisis con la oferta. Lever y Get on Board no declaran `ai-input`, y su propio texto dice que eso no da ni quita permiso [11][17][23].
- **El falso éxito de Greenhouse** (una oferta que no existe redirige al board y da 200) obliga a validar que la respuesta sea una oferta: que no haya redirección fuera del path `/jobs/{id}`, o que la API devuelva 200.
- **El tamaño varía mucho:** de 14 KB (Workday) a 727 KB (Lever). Un límite de 1 MB rompería Lever con poco margen; uno de 2 MB, como el del servicio `pdf`, alcanza.
- **El JSON-LD trae la fecha de publicación** (`datePosted`) que el alcance §5.2 le pide a la IA, y que alimenta la métrica de días hasta postular del glosario.

## 4. Lo que dicen los términos, en detalle

- **LinkedIn** [2][3][4]. El User Agreement (vigente desde el 3-11-2025) obliga también a quien no tiene sesión. Prohíbe usar software, scripts o robots para scrapear o copiar el servicio, y copiar información obtenida de él sin consentimiento. Las Crawling Terms piden permiso escrito por email. La Job Posting API sirve para publicar ofertas «on behalf of customers»; «We are currently not accepting new partnerships». Confirma la pregunta #7: no.
- **Indeed** [26]. La versión argentina dice «Última actualización: 1 de abril de 2026» y la de indeed.com, «September 29, 2026». Las dos prohíben el acceso automatizado aun para un pedido suelto («de forma masiva o de otro modo»). La única salida es un «Conector de IA permitido» que ofrece Indeed, con sesión de Indeed y en beta.
- **Computrabajo** [6]. Además de la cláusula de scripts, el aviso legal permite copiar contenido solo si es «estrictamente necesario para la correcta utilización de los servicios». Leerlo como permiso para una app de terceros es forzarlo. En la sección sobre herramientas de IA prohíbe extraer datos, «incluido el scrapping».
- **Bumeran y ZonaJobs** [8][10]. La cláusula de §1.5.1 no nombra robots ni scraping, pero un pedido desde el servidor de otra app es «software… u otro mecanismo para navegar» que no es de Bumeran. El pie de los dos sitios dice «Jobint». **Sin verificar** su relación con Navent.
- **Get on Board** [12][13]. Es el único documento que habla del caso exacto. La condición (j) prohíbe usar la API pública en productos que les cobran a quienes buscan trabajo, pero no aplica a «a general-purpose tool, such as a web browser, feed reader or AI assistant» que la consulta «at the request of one of its users». El resto de las condiciones sí aplica, y dos chocan con cómo guarda la oferta Apply Lane:
  - (c) mostrar título, empresa, salario, ubicación y condiciones «without changes»: el usuario corrige lo que extrajo la IA (§5.2);
  - (d) refrescar cada 24 h y sacar en 24 h la oferta que dejó de publicarse: la oferta guardada es la referencia de una postulación ([ADR-0002](../adr/0002-oferta-postulacion-cv-enviado.md)) y no debería desaparecer.

  La página HTML no está cubierta por §7.1, y para otros usos la sección pide acuerdo escrito previo (contacto: info@getonbrd.com).
- **Greenhouse, Lever, Ashby, Workable** [14][16][18][19][22][24]. Sus términos principales son contratos con las empresas clientes. Los boards públicos no enlazan términos para visitantes. Lever es el único que se pronuncia, y lo acepta. Greenhouse prohíbe medios automatizados solo dentro de My Greenhouse (cuentas de candidatos).
- **Workday** [28]. Los términos de workday.com prohíben robots y extracción de datos, y también «Bypass or ignore instructions contained in our robots.txt file». Dicen que alcanzan a los sitios que los referencian, y la página de NVIDIA en myworkdayjobs.com no los referencia (solo enlaza la política de privacidad del empleador). Es la zona gris más grande de la lista.

## 5. Recomendación (hipótesis para el equipo, no decisión)

**Construirlo, acotado y sin headless.** El costo está en la guardia contra pedidos internos (§6), que sirve también para las integraciones de S11. El resto es un GET y una extracción de JSON-LD que ya tiene un camino de salida: pegar el texto.

Sitios, en orden:

1. **Lever** (`jobs.lever.co/{site}/{id}`, `jobs.eu.lever.co/…`). JSON-LD en la página, 404 claro, y el único que dice por escrito que acepta el scraping [17]. Alternativa con menos bytes: su API, `api.lever.co/v0/postings/{site}/{id}`, aunque no trae el nombre de la empresa.
2. **Greenhouse** (`job-boards.greenhouse.io/{board}/jobs/{id}` y `boards.greenhouse.io/…`, que redirige). Por su API oficial, `boards-api.greenhouse.io/v1/boards/{board}/jobs/{id}`, derivada de los dos segmentos del path. Da datos estructurados y un 404 limpio, en lugar del falso éxito de la página [15].
3. **Ashby** (`jobs.ashbyhq.com/{board}/{id}`). JSON-LD en la página. No por su API, que devuelve el board entero.
4. **Get on Board**, si el equipo acepta las condiciones de §7.1 o si GoB confirma por escrito el caso de uso (§4). Técnicamente es el más simple de la región, y la condición (j) muestra que contemplan este uso.
5. **Workday** (`{tenant}.wd{n}.myworkdayjobs.com/…`), si el equipo acepta la zona gris de §4. Técnicamente funciona con JSON-LD, pero la empresa sale como entidad legal y el usuario la va a tener que corregir.

Fuera:

- **LinkedIn, Indeed, Computrabajo, Bumeran y ZonaJobs**, por sus términos. Bumeran y ZonaJobs, además, bloquean.
- **Workable**, porque pide headless o un endpoint no documentado. Se puede revisar si Workable documenta su API pública o si aparece demanda.
- **Cualquier dominio propio de una empresa**, aunque use un ATS por detrás (por ejemplo, `?gh_jid=` de Greenhouse en un sitio de carreras propio): no está en la lista, así que cae a pegar texto.

Cómo extraer:

- **Un solo camino genérico para los sitios con JSON-LD:** buscar el `JobPosting` en `application/ld+json` (y en Microdata, si entra Get on Board) y pasar `title`, `hiringOrganization.name`, `datePosted` y `description` a la extracción de T11b ([#74](https://github.com/Apply-Lane/platform/issues/74)).
- **Un solo adaptador por API:** el de Greenhouse.
- La `description` del JSON-LD y el `content` de Greenhouse son HTML. Se convierten a texto con un parser y nunca se renderizan como HTML. Después reciben el mismo trato contra instrucciones inyectadas que una oferta pegada (T11b).
- Si no hay `JobPosting` o el estado no es 200, es una falla. No se usa el texto visible de una página cualquiera: una página de login o de error no es una oferta.

Qué haría cambiar la recomendación:

- Si el equipo cree que, sin los portales generalistas, el atajo no justifica la guardia de §6, T25 se cierra sin implementar, como prevé su criterio.
- Si GoB responde que sí, Get on Board sube al primer lugar: es el sitio de ofertas tech de la región.
- Si los usuarios piden Workable, primero se le pregunta a Workable antes de sumar headless.
- No hay datos de qué parte de las ofertas que ven los usuarios viene de cada sitio (**sin verificar**). Un recuento de las URLs que se guarden durante el uso real diría si vale ampliar la lista.

## 6. Cómo se evitan los pedidos a direcciones internas (para T25)

El caso es el «Case 1» de OWASP: la app solo habla con destinos identificados. OWASP pide comparar el dominio en forma estricta, permitir solo `https`, conectarse solo a la IP validada y no seguir redirecciones automáticamente [30]. También advierte que «Domain allowlisting alone does not prevent DNS rebinding» [30]. Concretamente:

1. **Parsear con `new URL()` y rechazar** si:
   - el protocolo no es `https:`;
   - hay usuario o contraseña;
   - el puerto no es el por defecto (vacío);
   - el `hostname` es una IP literal (`net.isIP` sobre el hostname sin corchetes) [31].

   `new URL()` normaliza formas numéricas: `https://2130706433/`, `https://0x7f.1/` y `https://127.1/` dan `127.0.0.1`, y `[::ffff:127.0.0.1]` da `[::ffff:7f00:1]` (prueba propia; WHATWG URL [54]). Validar siempre el `hostname` ya parseado, nunca el texto pegado.
2. **Lista cerrada de hosts**, comparada exacta contra el `hostname` (que `URL` ya pasa a minúsculas). Para Workday, una expresión anclada del tipo `^[a-z0-9-]+\.wd[0-9]+\.myworkdayjobs\.com$`. Rechazar un punto final (`localhost.` conserva el punto; prueba propia). Cada sitio valida también la forma del path, por ejemplo `/{board}/jobs/{id}` en Greenhouse. Con la lista, `localhost`, `db`, `pdf`, `frontend`, `host.docker.internal` y `metadata.google.internal` nunca pasan.
3. **Validar la IP en el momento de conectar**, no antes. Una función `lookup` propia resuelve todas las direcciones (`dns.lookup` con `all: true` [32]) y falla si **alguna** cae en la lista de bloqueo. Va en `https.request({ lookup })` [33], o en un `Agent` del paquete `undici` con `connect: { lookup }` pasado como `dispatcher` al `fetch` [35][37].
   - Como el `lookup` corre dentro de `net.connect`, la conexión va a la IP validada y el SNI y el certificado siguen siendo los del nombre. El `fetch` global de Node no acepta `lookup` sin un `dispatcher` del paquete npm `undici` [34].
   - En la prueba propia (Node 22.23.5) el `lookup` se llamó con `all: true` (por `autoSelectFamily`, que viene activo desde Node 20 [31]), así que tiene que devolver un arreglo en ese caso.
   - El `lookup` **no se llama para IPs literales**: `127.0.0.1` se conectó igual (prueba propia). Por eso el paso 1 las rechaza antes.
   - Como segunda capa, verificar `socket.remoteAddress` contra la misma lista al conectar, antes de mandar el pedido.
   - Sin keep-alive (un agente sin reutilización de sockets), para que cada pedido pase por la validación: los agentes que reusan sockets no revalidan [57].
4. **Lista de bloqueo con `net.BlockList`** (del núcleo de Node; no usar el paquete `ip`, con CVE-2023-42282 y CVE-2024-29415, esta última sin parche [55][56]). Rangos, de los registros de IANA [40][41] y de la tabla de OWASP [30]:
   - IPv4: `0.0.0.0/8` (en macOS y Linux `0.0.0.0` llega a localhost: prueba propia [58]), `10/8`, `100.64/10`, `127/8`, `169.254/16` (metadata de nube: `169.254.169.254` en AWS, GCP y Azure [42][43][44]), `172.16/12`, `192.0.0/24`, `192.0.2/24`, `192.168/16`, `198.18/15`, `198.51.100/24`, `203.0.113/24`, `224/4`, `240/4` y `255.255.255.255`.
   - IPv6: `::/128`, `::1/128`, `::ffff:0:0/96` (IPv4 mapeada), `64:ff9b::/96` y `64:ff9b:1::/48` (NAT64), `100::/64`, `2001::/32` (Teredo), `2001:db8::/32`, `2002::/16` (6to4), `fc00::/7` (incluye `fd00:ec2::254` de AWS), `fe80::/10` y `ff00::/8`.
   - `BlockList` compara una regla IPv4 contra la forma mapeada `::ffff:127.0.0.1` (la documentación lo muestra [31] y la prueba propia lo confirmó). No decodifica el IPv4 embebido en NAT64 ni en 6to4: por eso esos prefijos se bloquean enteros. Bloquear NAT64 rompe el caso raro de una red solo IPv6 con DNS64, que se acepta.
5. **Docker** [45][46]:
   - En una red definida por el usuario, el DNS embebido (`127.0.0.11`) resuelve los nombres de servicio a IPs privadas de la red de Compose.
   - En Docker Desktop, `host.docker.internal` resuelve a una IP interna del host. Ahí escucha, por ejemplo, un Ollama local.
   - Los pasos 2 y 4 cubren esos casos.
   - El `backend` necesita salida a internet de todos modos, por el LLM. La red `internal` del ADR-0007 protege al `pdf` de internet, no del `backend`, que la comparte: la que separa el fetcher de `db` y `pdf` es la guardia.
6. **Redirecciones manuales:** `redirect: 'manual'` en `fetch`, o `https.request`, que nunca las sigue.
   - El `fetch` de Node devuelve el 3xx real con `Location` legible, no una respuesta `opaqueredirect` [36] (prueba propia: 302 con `location` legible).
   - Cada `Location` se resuelve contra la URL actual y vuelve a pasar los pasos 1 a 4. Máximo 3 saltos.
   - Los casos reales son `boards.greenhouse.io` → `job-boards.greenhouse.io` y el agregado de la categoría en Get on Board, ambos dentro de la lista.
7. **Tiempo y tamaño:** 10 s para todo el pedido con `AbortSignal.timeout` [34]; con `undici`, también `headersTimeout` y `bodyTimeout`, que por defecto son de 300 s [37].
   - Cortar a los 2 MB de cuerpo, contados después de descomprimir. Con `https.request`, mandando `Accept-Encoding: identity` o contando al descomprimir. `maxResponseSize` de `undici` viene desactivado por defecto [37].
8. **Respuesta:**
   - Solo 200.
   - `Content-Type` `text/html`, o `application/json` para el adaptador de Greenhouse.
   - Fuera de eso, es una falla con el mensaje de T25.
9. **Encabezados:**
   - Solo `User-Agent` genérico y `Accept`.
   - Sin `Cookie`, `Referer` ni `Authorization`.
   - Se ignora `Set-Cookie`: en la prueba la mandaron 6 de las 9 páginas de oferta.
   - Los logs registran el host y el resultado, no el contenido.
10. **Tests** (además de las páginas guardadas que pide T25):
    - Una tabla del validador con `2130706433`, `0x7f.1`, `[::ffff:127.0.0.1]`, `0.0.0.0`, `localhost.`, `db`, `pdf`, `host.docker.internal`, `169.254.169.254`, `metadata.google.internal`, `http://`, puertos distintos de 443 y un usuario en la URL.
    - Un test con un `lookup` falso que devuelve una IP privada para un host permitido, que simula el DNS rebinding.
    - Un test con un servidor que redirige a un host fuera de la lista.

Las pruebas propias corrieron en Node 22.23.5 (undici 6.29.1). Node 24 trae undici 7 [39]. Los tests de T25 las repiten en la imagen del back.

## 7. Excepción propuesta a §5.8

Hoy: «los datos no salen de la máquina salvo hacia el LLM que el usuario configuró». Redacción propuesta, para que el equipo la apruebe en [DOC01 (#72)](https://github.com/Apply-Lane/platform/issues/72):

> Los datos no salen de la máquina salvo hacia el LLM que el usuario configuró. Única excepción: cuando el usuario pega la URL de una oferta y pide traerla, la app pide esa página, y solo si es de un sitio de la lista de sitios admitidos. Al sitio solo le llega la URL, sin cookies ni ningún dato de la cuenta. Como en cualquier visita, el sitio ve la dirección IP pública de la máquina.

Y el criterio de [T10 (#26)](https://github.com/Apply-Lane/platform/issues/26) («El único pedido de red hacia afuera es al proveedor configurado») pasaría a decir: «Los únicos pedidos de red hacia afuera son al proveedor configurado y, cuando el usuario trae una oferta desde su URL, al sitio de esa oferta (§5.8)».

Por qué la última frase: el pedido no lleva datos de la cuenta, pero sí revela que alguien desde esa IP miró esa oferta. Es lo mismo que abrirla en el navegador, que es lo que el usuario haría sin el atajo. Si entra Get on Board por su API, la atribución con link que pide su condición (a) es una obligación de interfaz para T25, no un dato que sale.

## 8. Headless y el contenedor `pdf`

**Recomendación: no usar headless.** Ninguno de los sitios recomendados lo necesita. Solo serviría para Workable, que queda fuera, y no sirve para Bumeran ni ZonaJobs, que lo bloquean.

Reutilizar el contenedor `pdf` choca con casi todo lo que decidió el ADR-0007:

- **Red:** la decisión 3 lo pone en una red `internal`, solo con `backend`. En una red interna no hay ruta hacia afuera [47][48] y, con Docker Engine parcheado por CVE-2024-29018, tampoco se resuelven nombres públicos [49]. Traer una página exige sacarlo de esa red.
- **JavaScript y pedidos:** el ADR corre la página sin JavaScript y bloquea todo pedido que no sea `data:`. Una SPA como Workable necesita JavaScript y pidió unos 50 recursos a 4 hosts (prueba propia), así que la lista de hosts tendría que incluir CDN de terceros.
- **Sandbox:** Chrome corre con `--no-sandbox` porque solo imprime HTML propio y sin scripts (decisión 3). Correr JavaScript arbitrario de internet en ese mismo navegador vivo, que también imprime los CVs, es otro nivel de riesgo.
- **Validación de IP:** la intercepción de Puppeteer no ve la IP antes de conectar; `remoteAddress()` existe solo en la respuesta [50][51], y en el protocolo de DevTools la IP es un campo de la respuesta, no del pedido pausado [52]. Así que el paso 3 de §6 no se puede replicar ahí. Un proxy filtrante tampoco alcanza solo: Chromium manda directo, sin proxy, los pedidos a loopback y link-local (`169.254/16`) salvo con `--proxy-bypass-list="<-loopback>"` [53].

Si algún día hace falta headless, va en un contenedor aparte, sin acceso a la red interna, con salida solo por un proxy filtrante y con el sandbox de Chrome activo. Eso es un ADR (§9). El criterio de T25 «se reutiliza el servicio `pdf`» queda sin efecto, porque S9 no recomienda headless.

## 9. Si hace falta un ADR

**No por ahora.**

- La lista de sitios es configuración y se cambia con un PR.
- La guardia de §6 es implementación, con tests.
- La excepción a §5.8 es un cambio de alcance: va en `alcance-mvp.md` por DOC01 (#72), con el ajuste del criterio de T10.
- El ADR-0007 queda intacto.

**Sí haría falta un ADR-0008** si el equipo decide usar headless para traer ofertas, porque revisa la decisión 3 del ADR-0007. Diría:

- en qué contenedor corre: no `pdf`, sino uno propio;
- su red: sin acceso a `db`, `pdf` ni `backend` salvo por un puerto, y con salida solo por un proxy con lista de hosts y `<-loopback>`;
- que Chrome corre con sandbox (con un perfil de seccomp, no `SYS_ADMIN`);
- que nunca comparte navegador con la impresión de CVs;
- qué sitios lo justifican.

## 10. Cómo reproducir las pruebas

El prototipo no se mergea y quedó fuera del repo. Para repetirlo:

```sh
UA='Mozilla/5.0 (compatible; job-posting-fetch-test/0.1)'

# robots.txt de cada sitio
curl -s -A "$UA" https://jobs.lever.co/robots.txt

# Pedido simple a una oferta: estado, tipo, tamaño, redirecciones
curl -sS -L --max-redirs 5 --proto '=https' --max-time 20 --max-filesize 5000000 \
  -A "$UA" -H 'Accept: text/html' -D oferta.h -o oferta.html \
  -w '%{http_code} %{content_type} %{size_download} %{num_redirects} %{url_effective}\n' \
  'https://jobs.lever.co/{site}/{id}'
grep -c 'application/ld+json' oferta.html
grep -o '"@type": *"JobPosting"' oferta.html
grep -o 'itemtype="http://schema.org/JobPosting"' oferta.html

# APIs oficiales
curl -s -A "$UA" 'https://boards-api.greenhouse.io/v1/boards/{board}/jobs/{id}'
curl -s -A "$UA" 'https://api.lever.co/v0/postings/{site}/{id}'
curl -s -A "$UA" 'https://www.getonbrd.com/api/v0/search/jobs?query=developer&per_page=3'
```

- **Headless:** `npm install puppeteer-core@25.18.1` en un directorio aparte. Lanzar el Chrome instalado (`executablePath`) en modo headless con un `userDataDir` temporal, sin tocar el User-Agent. Activar la intercepción solo para contar hosts y descartar imágenes y fuentes, ir a la URL con `waitUntil: 'networkidle2'` y medir `document.body.innerText.length` y los `script[type="application/ld+json"]`.
- **Pruebas de URL y `lookup`:** `new URL(x).hostname` para las formas de §6.1; `net.BlockList` con `addSubnet('127.0.0.0', 8, 'ipv4')` y `check('::ffff:127.0.0.1', 'ipv6')`; y un `http.get` con `lookup` propio contra un servidor local en `127.0.0.1`, que muestra que la IP literal no pasa por el `lookup`.
- **Ofertas usadas** (vencen; buscar otras vigentes):
  - Greenhouse: `gitlab/jobs/8771512002`.
  - Lever: `palantir/6ed76ce8-4156-4b60-b120-403538bd66cd`.
  - Ashby: `openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3`.
  - Workable: `huggingface/j/81B46579FE`.
  - Workday: NVIDIA, `JR2030926`.
  - Get on Board: `junior-salesforce-developer-crest-it-resources-llc-remote`.
  - Computrabajo: `…-B4EA30B21F73083E61373E686DCF3405`.
  - Bumeran: `…-1118685393.html`.
  - ZonaJobs: `…-2194531.html`.

## 11. Lo que quedó sin verificar

- **LinkedIn:** que no exista ninguna API oficial para leer ofertas. Solo se revisó la Job Posting API, que es para publicar. Su HTML no se probó, por diseño.
- **Indeed:** su HTML no se probó, por robots.txt.
- **Bumeran y ZonaJobs:** sus términos se leyeron en la página renderizada (son SPA), no en el HTML servido. Su relación con Navent no está verificada.
- **Workday:** si sus términos alcanzan a `*.myworkdayjobs.com`. Su endpoint `/wday/cxs/` no tiene documentación oficial.
- **Workable:** si su endpoint de widget es una API pública oficial. No encontré documentación propia, solo de terceros.
- **Variantes de URL no probadas:**
  - la región EU de Greenhouse (`job-boards.eu.greenhouse.io`);
  - la de Lever (`jobs.eu.lever.co`, que sale solo del README);
  - los dominios propios con `gh_jid`;
  - las ofertas vencidas en Computrabajo, Workday y Get on Board.
- **Límites de tasa:** cuánto limitan Greenhouse y Lever los GET. No publican cifras.
- **Bloqueos:** si Cloudflare trata distinto a `chrome-headless-shell` (el binario del contenedor `pdf`) que al Chrome instalado, y si el resultado cambia con otra IP u otro día. Una prueba de un día no garantiza que los sitios del pedido simple no agreguen protecciones después.
- **Node 24 y undici:** las pruebas propias corrieron en Node 22 (undici 6). No está verificado el comportamiento con undici 7, ni que su interceptor `dns` conecte a la IP validada [38]. Tampoco que `maxResponseSize` cuente bytes descomprimidos.
- **Docker:** el DNS de una red `internal` en Docker Desktop (el aviso del CVE dice que Desktop no estaba afectado), y que `host.docker.internal` exista en Docker Engine de Linux sin `extra_hosts`.
- **Puppeteer:** si su intercepción ve los pedidos de service workers, web workers y WebSockets. Solo importa si se reabre el headless.
- **Uso real:** qué parte de las ofertas que ven los usuarios viene de cada sitio.

## 12. Fuentes (consultadas el 2026-12-02)

**Sitios de ofertas**

1. LinkedIn, robots.txt, https://www.linkedin.com/robots.txt
2. LinkedIn, User Agreement (vigente desde el 3-11-2025), §1.2 y §8.2, https://www.linkedin.com/legal/user-agreement
3. LinkedIn, Crawling Terms and Conditions (revisión del 25-5-2017), https://www.linkedin.com/legal/crawling-terms
4. Microsoft Learn, «LinkedIn Job Posting API overview», https://learn.microsoft.com/en-us/linkedin/talent/job-postings/api/overview
5. Computrabajo Argentina, robots.txt, https://ar.computrabajo.com/robots.txt
6. Computrabajo Argentina, «Aviso legal» (14-10-2026), https://ar.computrabajo.com/avisolegal/
7. Bumeran, robots.txt, https://www.bumeran.com.ar/robots.txt
8. Bumeran, «Términos y condiciones» (2-12-2022), §1.3.2, §1.5.1 y §12.1, https://www.bumeran.com.ar/terminos-y-condiciones
9. ZonaJobs, robots.txt, https://www.zonajobs.com.ar/robots.txt
10. ZonaJobs, «Términos y condiciones» (12-5-2023), §1.5.1 y §12.1, https://www.zonajobs.com.ar/terminos-y-condiciones
11. Get on Board, robots.txt, https://www.getonbrd.com/robots.txt
12. Get on Board, «Terms and Conditions Agreement», versión 1.3 (20-11-2026), §7.1 «Use of the public API», https://getonbrd.com/about/tos
13. Get on Board, «API Reference» y su especificación OpenAPI, https://www.getonbrd.com/api-doc.html y https://www.getonbrd.com/doc/openapi.yaml
14. Greenhouse, robots.txt, https://job-boards.greenhouse.io/robots.txt, https://boards.greenhouse.io/robots.txt y https://boards-api.greenhouse.io/robots.txt
15. Greenhouse, «Job Board API», https://docs.greenhouse.io/job-board.html (redirige desde developers.greenhouse.io)
16. Greenhouse, «My Greenhouse User Agreement» (29-1-2025), https://my.greenhouse.io/users/agreement; índice legal sin términos para visitantes: https://www.greenhouse.com/legal
17. Lever, robots.txt, https://jobs.lever.co/robots.txt y https://api.lever.co/robots.txt
18. Lever, «Postings API» (README), https://github.com/lever/postings-api
19. Lever, «Terms of Service» (25-8-2023), https://www.lever.co/legal/terms-of-service
20. Ashby, robots.txt, https://jobs.ashbyhq.com/robots.txt
21. Ashby, «Job Postings API», https://developers.ashbyhq.com/docs/public-job-posting-api
22. Ashby, «Terms» (29-9-2025), https://www.ashbyhq.com/resources/terms
23. Workable, robots.txt, https://apply.workable.com/robots.txt y https://www.workable.com/robots.txt
24. Workable, «Terms of use» del Job Board (21-9-2023), https://jobs.workable.com/terms
25. Indeed Argentina, robots.txt, https://ar.indeed.com/robots.txt
26. Indeed, «Condiciones del servicio» (AR, 1-4-2026), §21 y §22, https://ar.indeed.com/legal?hl=es; versión en inglés (29-9-2026): https://www.indeed.com/legal
27. Workday, robots.txt de un tenant, https://nvidia.wd5.myworkdayjobs.com/robots.txt
28. Workday, «Online Terms of Service» (13-8-2026), §2, https://www.workday.com/en-us/legal/site-terms.html
29. RFC 9309, «Robots Exclusion Protocol», §1, https://www.rfc-editor.org/rfc/rfc9309.txt

**Pedidos a direcciones internas**

30. OWASP, «Server-Side Request Forgery Prevention Cheat Sheet», https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
31. Node.js v24, `net` (`BlockList`, `isIP`, opciones `lookup` y `autoSelectFamily` de `socket.connect`), https://nodejs.org/docs/latest-v24.x/api/net.html
32. Node.js v24, `dns.lookup`, https://nodejs.org/docs/latest-v24.x/api/dns.html#dnslookuphostname-options-callback
33. Node.js v24, `http.request` (opción `lookup`) y `https.request`, https://nodejs.org/docs/latest-v24.x/api/http.html#httprequesturl-options-callback y https://nodejs.org/docs/latest-v24.x/api/https.html#httpsrequesturl-options-callback
34. Node.js v24, globales: `fetch` (basado en undici, `dispatcher`) y `AbortSignal.timeout`, https://nodejs.org/docs/latest-v24.x/api/globals.html
35. undici, `lib/core/connect.js` (las opciones de `connect` pasan a `net.connect`/`tls.connect`), https://github.com/nodejs/undici/blob/v7.8.0/lib/core/connect.js
36. undici, README, «Manual Redirect», https://github.com/nodejs/undici/blob/main/README.md#manual-redirect
37. undici, `Client` (`headersTimeout`, `bodyTimeout`, `maxResponseSize`, `connect`), https://github.com/nodejs/undici/blob/v7.8.0/docs/docs/api/Client.md
38. undici, interceptores (`redirect`, `dns`, `dump`), https://github.com/nodejs/undici/blob/main/docs/docs/api/Interceptors.md
39. Node.js, «Node.js 24.0.0» («includes Undici 7»), https://nodejs.org/blog/release/v24.0.0
40. IANA, «IPv4 Special-Purpose Address Registry», https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml; multicast: https://www.iana.org/assignments/multicast-addresses/
41. IANA, «IPv6 Special-Purpose Address Registry», https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry.xhtml; espacio IPv6: https://www.iana.org/assignments/ipv6-address-space/
42. AWS, «Access instance metadata», https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instancedata-data-retrieval.html
43. Google Cloud, «Query VM metadata», https://docs.cloud.google.com/compute/docs/metadata/querying-metadata
44. Microsoft Azure, «Instance Metadata Service», https://learn.microsoft.com/en-us/azure/virtual-machines/instance-metadata-service
45. Docker, «Networking overview» (DNS embebido en 127.0.0.11), https://docs.docker.com/engine/network/
46. Docker Desktop, «Networking how-tos» (`host.docker.internal`), https://docs.docker.com/desktop/features/networking/networking-how-tos/
47. Docker, Compose file reference, `networks`, `internal`, https://docs.docker.com/reference/compose-file/networks/
48. Docker, `docker network create`, «Network internal mode», https://docs.docker.com/reference/cli/docker/network/create/
49. Moby, GHSA-mq39-4gv4-mvpx (CVE-2024-29018), https://github.com/moby/moby/security/advisories/GHSA-mq39-4gv4-mvpx
50. Puppeteer, `Page.setRequestInterception`, https://pptr.dev/api/puppeteer.page.setrequestinterception
51. Puppeteer, `HTTPResponse.remoteAddress`, https://pptr.dev/api/puppeteer.httpresponse.remoteaddress
52. Chrome DevTools Protocol, dominio `Fetch`, https://chromedevtools.github.io/devtools-protocol/tot/Fetch/
53. Chromium, «Proxy support in Chrome», «Implicit bypass rules», https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md
54. WHATWG, URL Standard, «IPv4 parser», https://url.spec.whatwg.org/#concept-ipv4-parser
55. GitHub Advisory GHSA-78xj-cgh5-2h22 (CVE-2023-42282, paquete `ip`), https://github.com/advisories/GHSA-78xj-cgh5-2h22
56. GitHub Advisory GHSA-2p57-rm9w-gvfp (CVE-2024-29415, paquete `ip`, sin versión parcheada), https://github.com/advisories/GHSA-2p57-rm9w-gvfp
57. `request-filtering-agent`, README, https://github.com/azu/request-filtering-agent
58. Chromium blink-dev, «Intent to Deprecate and Remove: 0.0.0.0 for Private Network Access», https://groups.google.com/a/chromium.org/g/blink-dev/c/9uymCQNGVgw
