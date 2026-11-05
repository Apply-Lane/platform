# T01: Esqueleto del monorepo en Docker

| | |
|---|---|
| **Issue** | [#17](https://github.com/Apply-Lane/platform/issues/17) (fuente de verdad) |
| **Etapa** | Base |
| **Label** | `ready-for-human` |
| **Docs** | [ADR-0004](../../../adr/0004-stack.md) |
| **Pantallas** | — |

## Parent

#2

## Qué construir

El monorepo arranca con un solo comando: Next, Nest y PostgreSQL en contenedores, con hot reload en desarrollo y un build de producción. Next muestra un dato que viene de Nest y está guardado en PostgreSQL con Prisma. Es la base de todos los demás tickets.

## Incluye

- Monorepo con la app de frontend (Next), la de backend (Nest) y un paquete compartido de ejemplo usado por las dos.
- Dockerfiles multi-stage con target de desarrollo (hot reload) y de producción.
- Docker Compose con `web`, `api` y `db`. El contenedor `pdf` se suma en T08.
- Prisma con PostgreSQL: una migración inicial con la cuenta del usuario local (todo dato tendrá dueño, §5.8).
- Contrato tipado entre Next y Nest sin tipos duplicados; la elección queda escrita en el README del repo.
- Chequeo de tipos, lint y tests corriendo con un comando, y en CI de GitHub Actions en cada PR.
- README del repo con cómo levantar la app desde cero.

## No incluye

- Pantallas reales (T02 en adelante).
- Login o multiusuario.
- Despliegue.

## Criterios de aceptación

- [ ] Con la máquina limpia, un comando levanta `web`, `api` y `db`, y la página de inicio muestra un dato leído de PostgreSQL a través de Nest.
- [ ] Cambiar un archivo de Next o de Nest se refleja sin reconstruir imágenes.
- [ ] Romper un tipo del paquete compartido hace fallar el chequeo de tipos de las dos apps.
- [ ] Las imágenes de producción se construyen y arrancan sin dependencias de desarrollo.
- [ ] La cuenta del usuario local se crea sola en el primer arranque.
- [ ] La CI corre tipos, lint y tests en cada PR y falla si alguno falla.
- [ ] Ningún pedido de red sale de la máquina (sin telemetría).
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Clonar el repo en una carpeta nueva, seguir el README y levantar la app.
2. Abrir la página de inicio en Chrome y confirmar el dato que viene de la base.
3. Editar un texto en Next y otro en Nest y ver el cambio sin reiniciar.
4. En la pestaña Network de Chrome, confirmar que no hay pedidos a dominios externos.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `codebase-design`: decidir dónde van los límites entre apps y paquetes compartidos antes de crearlos.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

None (can start immediately).
