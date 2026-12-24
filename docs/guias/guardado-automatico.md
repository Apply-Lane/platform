# Guardado automático del editor (T04)

Para T04 (#20) y todo lo que guarde o previsualice un CV desde el editor.

El código está en `front/src/cv-editor/`: `document.ts` tiene el contenido, `history/` lo deshace y lo rehace, `autosave.ts` lo guarda, `sessions.ts` mantiene los dos fuera de la pantalla, `drafts.ts` los conserva al recargar y `preview/` muestra el papel. Para hacer editable otra sección: [Sumar una sección al CV](secciones-del-cv.md).

El editor manda muchos cambios chicos.

- **Guardar** es un `PUT` a un route handler (`/base-cvs/<id>/content`), que se lo pasa al back: manda el documento entero con la `revision` que leyó y devuelve la nueva con los avisos (ADR-0005, decisión 9 y actualización del 2026-11-23).
- **Por qué no una acción**, como el resto de los cambios: Next las despacha de a una y no se pueden cancelar. Un guardado que nadie contesta deja la cola ocupada, y ni el reintento sale. Además, el id de una acción cambia con cada versión de la app, y el editor puede llevar horas abierto. Como todo route handler que cambia algo, empieza con `rejectForeignRequest` y responde un `ActionResult`.
- **Cuándo**: tras una pausa de 800 ms al tipear, con un solo guardado en vuelo. Si hubo cambios mientras viajaba, al volver manda el documento más reciente, una sola vez.
- **Errores**, según `error.code`:
  - `conflict`: deja de guardar y avisa que el CV cambió en otra pestaña.
  - `not_found`: el CV se borró, en esta pestaña o en otra. Deja de guardar, lo dice y ofrece ir a la lista; lo escrito queda a la vista para copiarlo.
  - `validation_failed`, `bad_request` y `payload_too_large`: muestra el mensaje y espera a que el documento cambie, porque repetirlo daría lo mismo.
  - Cualquier otro: muestra el mensaje y reintenta solo a los 2 y 5 segundos y después cada 10, o con «Reintentar».
- **Respuesta perdida**: si no se sabe si un guardado entró, se repite el mismo documento antes de mandar lo nuevo. El back reconoce la repetición si no hubo nada más en el medio, y responde con la revisión actual, sin conflicto.
- **Pedido colgado**: a los 10 segundos se corta el pedido al back, y a los 15 el del navegador. Se trata como sin conexión. No se corta cuando el navegador se va: cerrar la pestaña no anula un guardado que ya salió.
- **Vista previa**: no espera al guardado ni va por una acción. En cada cambio, un route handler (`POST`, con el documento sin guardar) le pide el cuerpo del papel al back y cancela el pedido anterior. Así se cumple el ADR-0007 (decisión 7): la vista previa cambia con cada cambio, reemplazando solo el cuerpo y sin Chromium. Si en 10 segundos no hay respuesta, avisa y vuelve a pedirlo.
- Descartado: que el guardado devuelva el cuerpo renderizado. Es un pedido menos, pero ata la vista previa al ritmo del guardado y a sus errores.

## La sesión de edición

Cada CV que se abre tiene una sesión (`EditorSession`): el documento y su guardado. Vive en `CvSessionsProvider`, en el layout, y no en el editor. El guardado compara cuatro cosas, por referencia:

| | Qué es |
|---|---|
| documento | Lo que se ve en el editor |
| `saved` | Lo que tiene el back |
| `settled` | Lo último que el usuario dio por bueno: a esto vuelve al descartar |
| `sent` | Lo que se mandó y no se sabe si entró. Se repite igual hasta saberlo |

Hay algo por guardar (`pending`) si hay un `sent` o si el documento no es `saved`. Hay algo que el usuario puede perder (`unsaved`) si el documento no es `settled`.

- **Descartar es un cambio más**: el documento vuelve a `settled` y se guarda como cualquier otro. Si lo descartado ya había viajado y entra, el documento sigue siendo distinto de `saved`, y lo de antes se vuelve a guardar.
- **Al salir del editor sigue guardando.** Si no puede, un aviso lo dice en cualquier pantalla, con «Reintentar», «Volver al CV» y «Descartar cambios».
- **Al volver se retoma la misma sesión**, porque con «Atrás» Next muestra el contenido y la revisión de antes de editar. Se reemplaza por una nueva solo si no le queda nada por guardar y el servidor trae una revisión más nueva. Si no, dura lo que dure la página. Después de un conflicto sigue diciendo que el CV cambió, aunque se haya descartado.
- **Al recargar**, cada sesión con algo por guardar está en `sessionStorage` (`cv-draft:<id>`). El proveedor las retoma todas al montar, en cualquier pantalla, y las manda: si ya habían entrado, el back lo reconoce, y si el CV cambió, es un conflicto de verdad. Un borrador que esta versión de la app no sabe leer no se retoma ni se borra: lo dice un aviso. Al cambiar el formato de `Draft` o el `schemaVersion`, ajustar `drafts.ts`.
- **Antes de salir** con cambios sin guardar, el editor guarda y sigue; si no puede, pregunta. Chrome no deja frenar un segundo «Atrás» seguido: ahí vale lo anterior. Al cerrar o recargar la página pregunta el navegador, si falta guardar algo de cualquier CV.
- **Exportar a PDF** (`export/exporter.ts`) también vive en la sesión: salir del editor no la corta, y al volver se ve cómo terminó. Primero espera a `autosave.finish()`, y manda la `revision` que quedó. Si no se puede guardar, no exporta la anterior: lo dice. Si el back contesta que esa revisión ya es vieja, es otra pestaña, salvo que se haya seguido escribiendo acá: ahí exporta la nueva. Si contesta que el CV ya no existe, lo dice el estado del guardado (`autosave.gone`), igual que si lo hubiera visto un guardado.

### Las páginas que muestran datos de un CV

El guardado no pasa por una acción, así que Next no se entera: con «Atrás» muestra la página como se cargó, con la lista en el orden viejo o un análisis que no avisa que el CV cambió. Una página nueva que muestre datos de un CV pone `<RefreshAfterEdits loadedAt={requestedAt()} />` (`src/cv-editor/refresh-after-edits.tsx`), con `requestedAt()` antes de leer: si después se guardó un CV en esa pestaña, la pide de nuevo.

### Desde la lista de CVs base (T09)

La lista cambia CVs que pueden tener una sesión con algo por guardar. Cada acción pasa por `sessions.ts`:

- **Duplicar y cambiar el idioma** parten de lo que tiene el back: `whenSaved` guarda antes lo que falte y, si no se puede, no se hacen y el diálogo dice qué hacer. Mientras espera ese guardado todavía no se mandó nada, y se puede cancelar.
- **Cambiar el nombre o el idioma** (`change`) no cierra la sesión. El nombre no toca la revisión ni el guardado: cambia el que dicen los avisos y el borrador. El idioma sube la `revision`, así que al abrir el CV empieza otra sesión con lo que trae el servidor. Un editor que ya estaba abierto, en otra pestaña o en esta si la respuesta tardó, se entera al guardar o al exportar: es un conflicto.
- **Analizar una oferta** también espera a `whenSaved`: el análisis parte de lo que tiene el back.
- **Borrar** (`remove`) cierra la sesión y borra el borrador. Quien esperaba ese guardado (`finish`) recibe `deleted`. Mientras se borra, un guardado de ese CV que falla no se avisa. Si el borrado falla, todo sigue como estaba.

## Deshacer y rehacer (T07)

El historial (`history/history.ts`) es de la sesión de edición: guarda los documentos anteriores, y volver a uno es un cambio más, que el guardado manda como cualquier otro. El editor cambia el documento con `history.change`; una sección no hace nada para que se pueda deshacer.

- **Qué es un paso**: cada cambio del documento, salvo al escribir. En un mismo campo, lo que se escribe o se borra de a una letra se junta en uno. Empieza otro después de un segundo sin escribir, al cambiar de campo, al agregar, borrar o mover un elemento (también con Enter en un bullet), y con cualquier cambio de más de una letra: pegar, cortar o borrar lo seleccionado son un paso aparte. Lo que se escribe enseguida en lugar de lo borrado va en ese mismo paso. Corregir una letra no corta. Lo que compone un teclado (un acento, japonés) es un solo paso.
- **Un cambio sin efecto no es un paso**, tampoco escribir algo y borrarlo enseguida.
- **Se vacía** cuando otro cambia el documento (descartar, retomar un borrador al recargar), porque lo reemplaza, y al salir del editor. Un guardado que falla, que el back rechaza o que da conflicto no lo toca: con un conflicto se puede deshacer, pero ya no se guarda nada.
- **Hasta 200 pasos** por CV. Los documentos comparten lo que no cambió, así que un paso ocupa lo que se editó.
- **Una fecha a medio escribir** no está en el documento. El campo la anota con `history.unfinished`, y deshacer la descarta antes de seguir con lo anterior. No se puede rehacer, y como toda edición nueva borra lo que se podía. Mientras haya una (`history.hasUnfinished`), el estado dice «Falta completar una fecha», y al salir, al cerrar o al recargar se pregunta, porque no se puede guardar. Un campo nuevo con un borrador propio tiene que hacer lo mismo, o soltarlo cuando cambia el valor, como `CvNamesField`.
- **Atajos** (`history/shortcuts.ts`): Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z y, fuera de Mac, Ctrl+Y. También toman el «Deshacer» del menú del navegador, para que nunca corra el suyo. También llegan desde la vista previa, que es otro documento (`preview/forward-keys.ts`). No hacen nada a mitad de una composición, con un diálogo abierto ni en un campo que no es del CV.
- **El foco** va a lo que cambió, con `reveal` ([Llevar el foco a un elemento](secciones-del-cv.md#llevar-el-foco-a-un-elemento)): sale de comparar los dos documentos (`history/difference.ts`). Al deshacer un elemento agregado, va al que queda en su lugar.
