# Guardado automático del editor (T04)

Para T04 (#20) y todo lo que guarde o previsualice un CV desde el editor.

El código está en `front/src/cv-editor/`: `document.ts` tiene el contenido, `autosave.ts` lo guarda, `sessions.ts` mantiene los dos fuera de la pantalla, `drafts.ts` los conserva al recargar y `preview/` muestra el papel. Para hacer editable otra sección: [Sumar una sección al CV](secciones-del-cv.md).

El editor manda muchos cambios chicos.

- **Guardar** es un `PUT` a un route handler (`/base-cvs/<id>/content`), que se lo pasa al back: manda el documento entero con la `revision` que leyó y devuelve la nueva con los avisos (ADR-0005, decisión 9 y actualización del 2026-11-23).
- **Por qué no una acción**, como el resto de los cambios: Next las despacha de a una y no se pueden cancelar. Un guardado que nadie contesta deja la cola ocupada, y ni el reintento sale. Además, el id de una acción cambia con cada versión de la app, y el editor puede llevar horas abierto. Como todo route handler que cambia algo, empieza con `rejectForeignRequest` y responde un `ActionResult`.
- **Cuándo**: tras una pausa de 800 ms al tipear, con un solo guardado en vuelo. Si hubo cambios mientras viajaba, al volver manda el documento más reciente, una sola vez.
- **Errores**, según `error.code`:
  - `conflict`: deja de guardar y avisa que el CV cambió en otra pestaña.
  - `validation_failed`, `bad_request`, `payload_too_large` y `not_found`: muestra el mensaje y espera a que el documento cambie, porque repetirlo daría lo mismo.
  - Cualquier otro: muestra el mensaje y reintenta solo a los 2 y 5 segundos y después cada 10, o con «Reintentar».
- **Respuesta perdida**: si no se sabe si un guardado entró, se repite el mismo documento antes de mandar lo nuevo. El back reconoce la repetición y responde con la revisión actual, sin conflicto.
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
- **Exportar a PDF** (`export/exporter.ts`) también vive en la sesión: salir del editor no la corta, y al volver se ve cómo terminó. Primero espera a `autosave.finish()`, y manda la `revision` que quedó. Si no se puede guardar, no exporta la anterior: lo dice. Si el back contesta que esa revisión ya es vieja, es otra pestaña, salvo que se haya seguido escribiendo acá: ahí exporta la nueva.
- **Cuando se pueda borrar un CV**, borrarlo tiene que descartar también su sesión y su borrador.
