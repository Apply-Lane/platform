# Guardado automático del editor (T04)

Para T04 (#20) y todo lo que guarde o previsualice un CV desde el editor.

**Decisión de P12, a revisar en T04.** El editor manda muchos cambios chicos.

- **Guardar** es una acción, como cualquier cambio: manda el documento entero con la `revision` que leyó y devuelve la nueva con los avisos (ADR-0005, decisión 9 y actualización del 2026-11-23). Sin `refresh()`: el editor ya tiene el documento, y volver a renderizar la ruta pediría el CV entero en cada guardado.
- **Cuándo**: el cliente espera una pausa al tipear (del orden de un segundo; el valor lo ajusta T04) y tiene como mucho un guardado en vuelo. Si hubo cambios mientras viajaba, al volver manda el documento más reciente, una sola vez. Next despacha las acciones de a una: un guardado por tecla haría una cola de guardados viejos y demoraría las demás acciones de la pantalla.
- **Errores**: con `error.code === 'conflict'` deja de guardar y avisa que el CV cambió en otra pestaña. Con cualquier otro, el indicador muestra `error.message` y se reintenta.
- **Vista previa**: no espera al guardado ni va por una acción. En cada cambio, un route handler (`POST`, con el documento sin guardar) le pide el cuerpo del papel al back y cancela el pedido anterior. Así se cumple el ADR-0007 (decisión 7): la vista previa cambia con cada cambio, reemplazando solo el cuerpo y sin Chromium. Por una acción, cada actualización esperaría al guardado en vuelo.
- Descartado: guardar por un route handler, que no tiene cola. Sería una segunda vía para cambiar datos, sin el chequeo de origen que Next hace en las acciones, y la cola ya no molesta si el cliente junta los cambios.
- Descartado: que el guardado devuelva el cuerpo renderizado. Es un pedido menos, pero ata la vista previa al ritmo del guardado y a sus errores.
