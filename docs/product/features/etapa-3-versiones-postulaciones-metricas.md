# Etapa 3: versiones, postulaciones, estados y métricas

| | |
|---|---|
| **Estado** | Borrador para revisar en equipo. |
| **Fecha** | 2026-11-03 |
| **Alcance** | [§5.6](../alcance-mvp.md#56-versiones-de-cv), [§5.7](../alcance-mvp.md#57-postulaciones), [§5.10](../alcance-mvp.md#510-métricas-registradas-localmente-desde-el-primer-uso). |
| **ADRs** | [ADR-0002](../../adr/0002-oferta-postulacion-cv-enviado.md) (oferta, postulación y CV enviado inmutable). |
| **Pantallas** | Versiones (`d-versiones`), postulaciones en tablero y lista (`d-postulaciones`, `m-postulaciones`), detalle de postulación. |
| **Depende de** | Etapas 1 y 2. |

## Qué entrega

Cierra el loop. Cada optimización queda como versión de CV con etiqueta, empresa y puesto. El usuario registra la postulación con la versión que envió, sigue su estado y sus novedades en un tablero, y mira métricas que le dicen qué funcionó.

## Fuera de esta etapa

- Actualizar estados automáticamente desde el email (post-MVP).
- Exportar y respaldar los datos de la cuenta (etapa 4).
- Mejora continua automática de las sugerencias a partir de resultados (pregunta #25 sin definir qué se mide).

## User stories

### Versiones de CV

1. Como usuario, quiero que cada CV adaptado a una oferta quede como versión con etiquetas, empresa y puesto, para encontrarlo después.
2. Como usuario, quiero ver todas mis versiones con su CV base de origen, oferta y etiquetas, para elegir cuál reutilizar.
3. Como usuario, quiero editar una versión en el editor de contenido y exportarla a PDF, como hago con un CV base.
4. Como usuario, quiero reutilizar una versión en otra postulación, para no adaptar de nuevo un CV que ya sirve.
5. Como usuario, quiero ver el historial de una versión (de qué CV base salió, para qué oferta, qué sugerencias acepté, modifiqué o rechacé), para entender por qué es como es.
6. Como usuario, quiero saber en cuántas postulaciones usé cada versión.

### Postulaciones

7. Como usuario, quiero registrar una postulación a una oferta eligiendo la versión de CV que envié, para tener el registro de qué mandé.
8. Como usuario, quiero que la postulación guarde una copia fija del CV tal como lo envié, para que editar la versión después no cambie lo que figura como enviado.
9. Como usuario, quiero que se registren la fecha de la postulación y el tiempo hasta postular desde la publicación de la oferta.
10. Como usuario, quiero ver todas mis postulaciones en un tablero con una columna por estado, y también como lista, para saber en qué está cada una.
11. Como usuario, quiero cambiar el estado de una postulación con un select, sin estar obligado a arrastrar tarjetas.
12. Como usuario, quiero cargar novedades (confirmación de recepción, invitación a entrevista, rechazo) con su fecha, para tener el historial de cada postulación.
13. Como usuario, quiero abrir el detalle de una postulación y ver el CV enviado, las fechas, el tiempo hasta postular y las novedades.

### Métricas

14. Como usuario, quiero ver el tiempo que tardo desde cargar una oferta hasta exportar el CV, para saber si la herramienta me ahorra tiempo.
15. Como usuario, quiero ver cuántas sugerencias acepto, modifico y rechazo, por análisis y en total, para saber si la IA me sirve.
16. Como usuario, quiero ver cuántas postulaciones registro por semana.
17. Como usuario, quiero ver las respuestas (entrevista, rechazo, sin respuesta) por versión de CV, para saber qué versiones funcionan mejor.
18. Como usuario, quiero ver el tiempo hasta postular y su relación con las respuestas, para saber si postular temprano cambia algo.

## Criterios de aceptación

### Versiones de CV

- [ ] Cada versión deriva de un CV base, está asociada a una oferta (empresa y puesto) y tiene cero o más etiquetas de texto libre.
- [ ] Las versiones creadas en la etapa 2 aparecen acá con su historial completo.
- [ ] Una versión se edita en el mismo editor de contenido y se exporta a PDF con el mismo template.
- [ ] Editar una versión no modifica su CV base ni los CVs enviados que salieron de ella.
- [ ] El historial de la versión muestra CV base de origen, oferta y cada sugerencia con su texto original, la propuesta y la decisión.
- [ ] La lista de versiones muestra etiquetas, empresa, puesto, CV base de origen y cantidad de postulaciones en que se usó, y se puede filtrar por etiqueta.
- [ ] No hay límite de cantidad de versiones (anti-objetivo 4).

### Postulaciones

- [ ] Una postulación nace cuando el usuario decide aplicar; no existe el estado «Pendiente de aplicar» (ADR-0002).
- [ ] Adjuntar un CV es opcional en cualquier postulación. Se puede adjuntar una versión de CV o el PDF que se envió (solo PDF, hasta 5 MB); sin adjunto, se muestra «sin CV enviado».
- [ ] El CV adjunto se puede agregar, reemplazar o quitar en cualquier momento. Cada cambio queda en el historial de la postulación con fecha.
- [ ] Si se adjuntó una versión, se guarda el CV enviado como copia de la versión en ese momento; editar la versión después no lo cambia. Si se adjuntó un PDF, se guarda tal cual. Ninguna acción posterior lo modifica.
- [ ] Guarda empresa, puesto, fecha de postulación (por defecto hoy, editable), fecha de publicación de la oferta y tiempo hasta postular en días. Sin fecha de publicación, el tiempo hasta postular figura como «sin dato» y no se cuenta en la métrica 5.
- [ ] Estados fijos: Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado, Sin respuesta, Retirada. Los cuatro últimos se muestran como finales. Las transiciones son libres.
- [ ] Una postulación nueva arranca en Aplicado.
- [ ] Cada cambio de estado queda en el historial con fecha.
- [ ] El usuario carga novedades con fecha y texto; se muestran en orden cronológico en el detalle.
- [ ] El tablero tiene una columna por estado con contador; cada tarjeta muestra empresa, puesto, versión enviada y días desde la postulación. Hay vista de lista alternativa.
- [ ] El estado se cambia con un select estándar; arrastrar es opcional.
- [ ] El detalle muestra el CV enviado (y permite exportarlo a PDF), fechas, tiempo hasta postular y novedades.
- [ ] Desde una oferta guardada se puede iniciar la postulación.
- [ ] Se puede agregar una postulación desde el tablero completando solo empresa y puesto: se crea por debajo una oferta mínima, con texto y fecha de publicación opcionales.

### Métricas

- [ ] Se calculan localmente a partir de eventos guardados desde la etapa 1; no hay datos que salgan de la máquina.
- [ ] **Métrica 1**: tiempo desde cargar la oferta hasta la primera exportación a PDF de una versión para esa oferta.
- [ ] **Métrica 2**: sugerencias aceptadas, modificadas y rechazadas, por análisis y acumuladas.
- [ ] **Métrica 3**: postulaciones registradas por semana.
- [ ] **Métrica 4**: respuestas por versión de CV: cuántas postulaciones con esa versión llegaron a Entrevista, Rechazado o Sin respuesta. Solo cuentan las postulaciones con una versión de CV adjunta; se dice cuántas quedaron afuera (sin CV o con PDF).
- [ ] **Métrica 5**: tiempo hasta postular por postulación y su relación con las respuestas.
- [ ] Con pocos datos, cada métrica muestra los números crudos y no saca conclusiones.

## Hipótesis y propuestas a confirmar

- **Propuesta aceptada por el equipo (2026-11-04)**: para la métrica 4, una postulación «llegó a Entrevista» si alguna vez estuvo en ese estado, aunque después pase a Rechazado. Alternativa: contar solo el estado actual.
- **Propuesta aceptada por el equipo (2026-11-04)**: «Sin respuesta» lo marca el usuario; la app no lo asigna sola por tiempo transcurrido. Un recordatorio automático queda para después.
- **Decidido por el equipo (2026-11-04)**: el tablero de postulaciones es un panel de seguimiento. Toda postulación tiene oferta, que puede ser mínima (empresa y puesto); el CV es opcional y puede ser una versión o un PDF. El ADR-0002 quedó ajustado.
- **Decidido por el equipo (2026-11-04)**: el CV adjunto a una postulación se puede agregar, reemplazar o quitar cuando el usuario quiera; el PDF adjunto acepta solo PDF de hasta 5 MB. Lo que se congela es cada adjunto: editar la versión de CV no cambia el que ya está adjunto; para cambiarlo, se adjunta otro.
