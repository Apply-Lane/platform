# T03: Crear y listar CVs base

| | |
|---|---|
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, CVs base](../../features/etapa-1-cv-base-editor-pdf.md) |
| **Pantallas** | Lista de CVs base (`d-cvs`) |

## Parent

#2

## Qué construir

El usuario crea un CV base con nombre e idioma, lo ve en la lista de CVs base y uno queda marcado como principal. El CV se guarda con el esquema tipado que definió el spike S1 (ADR-0005), vacío salvo el nombre.

## Incluye

- Esquema del CV en el paquete compartido, según ADR-0005.
- Crear un CV base con nombre e idioma (español o inglés).
- Lista de CVs base con nombre, idioma, marca de principal y fecha de última edición; estado vacío con la acción de crear el primero.
- El primero que se crea queda como principal; marcar otro desmarca el anterior.
- Abrir un CV base lleva al editor (vacío hasta T04).
- Contador de CVs base en la sidebar.

## No incluye

- Editar el contenido (T04 a T06).
- Duplicar, renombrar y borrar (T09).
- Importar (T24).

## Criterios de aceptación

- [ ] Se crean varios CVs base sin límite ni mensajes que sugieran uno.
- [ ] Siempre hay exactamente un principal cuando hay al menos un CV base.
- [ ] Cada CV base pertenece a la cuenta del usuario local.
- [ ] La lista muestra skeleton mientras carga y el estado vacío cuando no hay ninguno.
- [ ] Un error al guardar se muestra inline y no pierde lo cargado en el formulario.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Desde el estado vacío, crear un CV en español y otro en inglés; marcar el segundo como principal.
2. Recargar y confirmar que todo sigue igual.
3. Ver la lista en los cinco tamaños: en celular las tarjetas pasan a una columna.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T02](../base/T02-shell-y-tokens.md): Shell de la app con tokens y navegación responsive
- [S1](../spikes.md)
