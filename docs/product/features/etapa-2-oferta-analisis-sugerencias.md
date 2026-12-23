# Etapa 2: oferta, análisis y sugerencias

| | |
|---|---|
| **Estado** | Borrador para revisar en equipo. |
| **Fecha** | 2026-11-03 |
| **Alcance** | [§5.2](../alcance-mvp.md#52-ofertas) sin URL, [§5.3](../alcance-mvp.md#53-análisis), [§5.4](../alcance-mvp.md#54-sugerencias) sin pregunta de la IA, [§5.9](../alcance-mvp.md#59-llm) con un proveedor. |
| **ADRs** | [ADR-0001](../../adr/0001-cv-estructurado.md), [ADR-0002](../../adr/0002-oferta-postulacion-cv-enviado.md), [ADR-0003](../../adr/0003-llm-intercambiable-local-first.md). |
| **Investigación** | [Filtros ATS](../../research/2026-11-01-filtros-ats.md). |
| **Pantallas** | Nueva oferta (`d-oferta`), análisis de la oferta (`d-analisis`), editor de contenido con sugerencias (`d-editor`). |
| **Depende de** | Etapa 1. |

## Qué entrega

El núcleo del producto. El usuario configura su LLM, pega una oferta, pide el análisis contra un CV y revisa sugerencias por elemento en el editor de contenido: acepta, modifica o rechaza cada una. Nada cambia sin su decisión y nada se inventa.

## Fuera de esta etapa

- Pegar la URL de una oferta (etapa 4).
- Pregunta de la IA (etapa 4). Hasta entonces, un requisito que el CV no cubre se muestra en el análisis como no cubierto y no genera sugerencia.
- Etiquetas, reutilización e historial de versiones (etapa 3).
- Segundo proveedor de LLM (etapa 4).

## User stories

### LLM

1. Como usuario, quiero configurar mi proveedor de LLM y mi API key una sola vez, para usar la IA sin depender de una cuenta de Apply Lane.
2. Como usuario, quiero saber si mi configuración funciona antes de pedir un análisis, para no descubrir el error a mitad de camino.
3. Como usuario, quiero que mi API key quede solo en mi máquina, para no exponerla.

### Ofertas

4. Como usuario, quiero pegar el texto de una oferta que encontré afuera, para analizarla sin copiar campos a mano.
5. Como usuario, quiero que la IA complete empresa, puesto y fecha de publicación desde el texto, y poder corregirlos, para ahorrar tiempo sin perder control.
6. Como usuario, quiero guardar una oferta sin postular, para decidir después.
7. Como usuario, quiero ver la lista de mis ofertas guardadas, para volver a una.

### Análisis

8. Como usuario, quiero elegir con cuál de mis CVs base trabajo cada oferta y compararlo con ella y ver los hallazgos por categoría (parseo, palabras clave, requisitos, preguntas eliminatorias, heurísticas), para saber qué mejorar.
9. Como usuario, quiero ver cada requisito de la oferta con su marca (cubierto o no) y la evidencia en mi CV, para entender por qué está o no cubierto.
10. Como usuario, quiero ver «N de M requisitos cubiertos» en lugar de un puntaje, para tener un indicador que pueda explicar.
11. Como usuario, quiero que el análisis me avise de las preguntas eliminatorias que detecta en la oferta (autorización de trabajo, ubicación o huso horario, salario, años exigidos), para responderlas con consistencia en el formulario.
12. Como usuario, quiero que las heurísticas aparezcan marcadas como heurísticas, para distinguirlas de lo verificable.
13. Como usuario, quiero que el análisis funcione con ofertas y CVs en español o en inglés, y que me avise si el idioma del CV no es el de la búsqueda.

### Sugerencias

14. Como usuario, quiero ver cada sugerencia sobre el elemento del CV que toca, con el original, la propuesta y el porqué, para decidir con contexto.
15. Como usuario, quiero aceptar una sugerencia y ver el cambio al instante en la vista previa.
16. Como usuario, quiero modificar una sugerencia dando mi opinión, para que la IA la ajuste en vez de tener que reescribirla yo.
17. Como usuario, quiero rechazar una sugerencia y que la IA no vuelva a insistir con ella.
18. Como usuario, quiero que las sugerencias decididas queden visibles colapsadas con su estado, para tener el historial.
19. Como usuario, quiero que la IA solo reformule, reordene, resuma o enfatice lo que ya está en mi CV, para no terminar con experiencia que no tengo.
20. Como usuario, quiero que mi CV base no cambie por aceptar sugerencias para una oferta, para poder reutilizarlo en otras.

## Criterios de aceptación

### Configuración del LLM

- [ ] El usuario elige proveedor e ingresa su API key (o la dirección del modelo local, si el proveedor es Ollama). Se guardan solo en su máquina.
- [ ] Un botón «Probar conexión» confirma que la configuración responde, o muestra un error entendible (key inválida, sin conexión, modelo no encontrado).
- [ ] Sin LLM configurado, las acciones que lo necesitan explican qué falta y llevan a la configuración. Todo lo de la etapa 1 sigue funcionando.
- [ ] Todo acceso al LLM pasa por una única interfaz interna (ADR-0003): el análisis, las sugerencias y la extracción de la oferta no conocen al proveedor.
- [ ] Los datos solo salen de la máquina hacia el LLM configurado (§5.8).

### Ofertas

- [ ] Pegar el texto de la oferta crea una oferta; la IA propone empresa, puesto y fecha de publicación en campos editables. Si no encuentra la fecha, el campo queda vacío, no se inventa.
- [ ] La oferta guarda el texto original tal como se pegó.
- [ ] Una oferta se puede guardar sin análisis ni postulación. No aparece en el tablero de postulaciones (ADR-0002).
- [ ] La lista de ofertas muestra empresa, puesto, fecha de publicación y fecha de carga, con estado vacío.
- [ ] Al cargar una oferta se registra la fecha y hora de carga, para la métrica 1 de §5.10.

### Análisis

- [ ] El usuario elige con cuál de sus CVs base analizar la oferta; no hay uno por defecto. Si tiene uno solo, aparece ya elegido. Desde la etapa 4, también puede importar uno en ese momento.
- [ ] El resultado es una lista por categoría, sin puntaje único. Arriba muestra «N de M requisitos cubiertos».
- [ ] **Parseo**: los chequeos de §5.3 que se pueden evaluar sobre el CV y el template se informan uno por uno con su resultado.
- [ ] Los chequeos que dependen solo de la estructura del CV (email y teléfono presentes, fechas completas, títulos estándar, años de experiencia, brechas) se calculan sin LLM y dan siempre el mismo resultado para el mismo CV.
- [ ] **Palabras clave**: cada término de la oferta aparece como requerido o deseable, con si está en el CV con ortografía exacta. Señala siglas sin su forma expandida (heurística).
- [ ] **Requisitos**: cada requisito básico o preferido de la oferta aparece mapeado a los elementos del CV que lo cubren, o como no cubierto. Los años de experiencia se calculan desde las fechas de los puestos. Se señalan brechas mayores a seis meses.
- [ ] **Preguntas eliminatorias**: se listan las detectadas en la oferta, separadas del CV, con un aviso para responderlas con consistencia.
- [ ] **Heurísticas**: aparecen con la marca «heurística» (foto, DNI, fecha de nacimiento o estado civil para EE.UU.; una sola columna; contexto de empresas locales).
- [ ] Se avisa si el idioma del CV no coincide con el de la oferta.
- [ ] El producto no muestra ninguna cifra sin fuente (en particular, nada de «el 75% de los CVs no los ve un humano»).
- [ ] Cada evidencia del análisis apunta a un elemento concreto del CV; al tocarla, el editor lleva a ese elemento.
- [ ] El análisis queda guardado con la oferta y el CV analizado; se puede volver a ver sin pedirlo de nuevo.

### Sugerencias

- [ ] Cada sugerencia apunta a un único elemento del CV, nunca a una sección entera.
- [ ] La tarjeta muestra la ruta del elemento (por ejemplo, Experiencia › Empresa › bullet 2), el original, la propuesta, el porqué en una línea y los botones Aceptar, Modificar y Rechazar.
- [ ] **Aceptar** reemplaza el elemento y la vista previa lo refleja al instante.
- [ ] **Modificar** abre un campo «Tu opinión»; la IA devuelve una propuesta ajustada sobre el mismo elemento, que el usuario vuelve a decidir.
- [ ] **Rechazar** mantiene el original.
- [ ] Estados: pendiente, aceptada, modificada, rechazada. Todas se guardan con el texto original y la decisión.
- [ ] Un nuevo análisis de la misma oferta no repite una sugerencia rechazada.
- [ ] Ninguna sugerencia agrega experiencia, skills, logros, empresas, fechas o números que no estén en el CV base. Un requisito que el CV no cubre no genera sugerencia.
- [ ] Las sugerencias nunca se aplican sin una decisión del usuario.
- [ ] Al pedir sugerencias para una oferta se crea una versión de CV derivada del CV base y asociada a la oferta; las sugerencias se aplican sobre ella y el CV base no cambia.
- [ ] Cada decisión queda registrada con fecha, para la métrica 2 de §5.10.
- [ ] Deshacer (etapa 1) después de aceptar una sugerencia devuelve el elemento al texto original y la sugerencia a pendiente; no la marca como rechazada ni la cuenta como decisión en la métrica 2.

## Hipótesis y propuestas a confirmar

- **Propuesta aceptada por el equipo (2026-11-04)**: al pedir sugerencias para una oferta, la app crea una versión de CV derivada del CV base y asociada a la oferta, y las sugerencias se aplican sobre ella. Así se cumple «toda optimización produce una versión» (§5.6) y el CV base no cambia. La etapa 3 le suma etiqueta, reutilización e historial. Se descartó aplicar sobre una copia temporal, que obligaba a migrar o descartar esas copias en la etapa 3.
- **Propuesta aceptada por el equipo (2026-11-04)**: los chequeos verificables que dependen solo de la estructura (email y teléfono presentes, fechas completas, títulos estándar, años computables, brechas) se calculan sin LLM; el LLM se usa para extraer requisitos y palabras clave de la oferta, mapear evidencia y redactar sugerencias. Baja costo y hace reproducible lo verificable.
- **Propuesta aceptada por el equipo (2026-11-04)**: deshacer (etapa 1) después de aceptar una sugerencia devuelve el elemento al original y la sugerencia a pendiente; no la marca como rechazada.
- **Decidido por el equipo (2026-12-23)**: Claude es el primer proveedor, con Sonnet 5.5 como modelo sugerido ([nota de S5, §16](../../research/2026-12-02-s5-interfaz-del-llm.md)).
- **Abierta**: si el análisis se puede pedir también sobre una versión de CV (§5.3 dice «base o versión»). En esta etapa alcanza con el CV base; con versiones en la etapa 3 se habilita sobre ellas.
