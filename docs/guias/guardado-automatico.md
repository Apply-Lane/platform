# Guardado automático del editor (T04)

Para T04 (#20) y todo lo que guarde o previsualice un CV desde el editor.

El código está en `front/src/cv-editor/`: `document.ts` tiene el contenido, `autosave.ts` lo guarda, `sessions.ts` mantiene los dos fuera de la pantalla y `preview/` muestra el papel. Para hacer editable otra sección: [Sumar una sección al CV](secciones-del-cv.md).

El editor manda muchos cambios chicos.

- **Guardar** es una acción, como cualquier cambio: manda el documento entero con la `revision` que leyó y devuelve la nueva con los avisos (ADR-0005, decisión 9 y actualización del 2026-11-23). Sin `refresh()`: el editor ya tiene el documento, y volver a renderizar la ruta pediría el CV entero en cada guardado.
- **Cuándo**: tras una pausa de 800 ms al tipear, con un solo guardado en vuelo. Si hubo cambios mientras viajaba, al volver manda el documento más reciente, una sola vez. Next despacha las acciones de a una: un guardado por tecla haría una cola de guardados viejos y demoraría las demás acciones de la pantalla.
- **Errores**, según `error.code`:
  - `conflict`: deja de guardar y avisa que el CV cambió en otra pestaña.
  - `validation_failed`, `bad_request`, `payload_too_large` y `not_found`: muestra el mensaje y espera a que el documento cambie, porque repetirlo daría lo mismo.
  - Cualquier otro: muestra el mensaje y reintenta solo a los 2, 5, 10 y 30 segundos, o con «Reintentar».
- **Respuesta perdida**: si no se sabe si un guardado entró, se repite el mismo documento antes de mandar lo nuevo. El back reconoce la repetición y responde con la revisión actual, sin conflicto.
- **Pedido colgado**: a los 15 segundos sin respuesta se trata como sin conexión.
- **Documento muy grande**: se mide antes de mandarlo. Next corta una acción de más de 5 MB con un error que no dice por qué.
- **App actualizada**: si el servidor ya no conoce la acción, pide recargar y no insiste.
- **Vista previa**: no espera al guardado ni va por una acción. En cada cambio, un route handler (`POST`, con el documento sin guardar) le pide el cuerpo del papel al back y cancela el pedido anterior. Así se cumple el ADR-0007 (decisión 7): la vista previa cambia con cada cambio, reemplazando solo el cuerpo y sin Chromium. Por una acción, cada actualización esperaría al guardado en vuelo.
- Descartado: guardar por un route handler, que no tiene cola. Sería una segunda vía para cambiar datos, sin el chequeo de origen que Next hace en las acciones, y la cola ya no molesta si el cliente junta los cambios.
- Descartado: que el guardado devuelva el cuerpo renderizado. Es un pedido menos, pero ata la vista previa al ritmo del guardado y a sus errores.

## La sesión de edición

Cada CV que se abre tiene una sesión (`EditorSession`): el documento, su guardado y la última revisión conocida. Vive en `CvSessionsProvider`, en el layout, y no en el editor.

- **Al salir del editor sigue guardando.** Si no puede, un aviso lo dice en cualquier pantalla, con «Volver al CV», «Reintentar» y «Descartar cambios».
- **Al volver se retoma la misma sesión**, porque con «Atrás» Next muestra el contenido y la revisión de antes de editar. Se reemplaza por una nueva solo si no le queda nada por guardar y el servidor trae una revisión más nueva, o si se descartó después de un conflicto. Si no, dura lo que dure la página.
- **Al recargar**, lo que faltaba guardar está en `sessionStorage` (`cv-draft:<id>`), con la revisión sobre la que se escribió. Se retoma mandándolo: si ya había entrado, el back lo reconoce, y si el CV cambió, es un conflicto de verdad. Se borra al guardar y al descartar. Cuando se pueda borrar un CV, borrarlo tiene que descartar su sesión.
- **Antes de salir** con cambios sin guardar, el editor guarda y sigue; si no puede, pregunta. Chrome no deja frenar un segundo «Atrás» seguido: ahí vale lo anterior. Al cerrar la pestaña avisa el navegador.
- **Descartar** vuelve el documento a lo último guardado, y lo que se escriba después se guarda como siempre. Si lo descartado ya había viajado, la sesión averigua si entró y, si entró, guarda de nuevo lo anterior.
