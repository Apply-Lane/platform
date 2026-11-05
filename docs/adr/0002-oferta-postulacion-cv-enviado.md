---
status: accepted
date: 2026-11-01
---

# Oferta y Postulación son entidades distintas, y la postulación guarda un CV enviado inmutable

Una oferta guardada no es una postulación: la Oferta existe desde que el usuario la carga, y la Postulación nace cuando decide aplicar y elige una Versión de CV. Por eso no existe el estado «Pendiente de aplicar» que tenía la visión original. Además, la postulación guarda una copia inmutable de la versión tal como se envió (el CV enviado), aunque eso duplique contenido: la versión sigue siendo editable para postulaciones futuras y, si la postulación referenciara la versión, el historial de qué CV obtuvo qué respuesta se rompería con la primera edición. Ese historial es la base de la mejora continua, el diferencial del producto.

## Opciones consideradas

- **Una sola entidad con estado «Pendiente de aplicar»**: obliga a tener postulaciones sin CV ni fecha y ensucia las métricas de respuesta. Rechazada.
- **La postulación referencia la versión**: evita duplicar, pero el CV asociado a una postulación cambia cada vez que se edita la versión. Rechazada.

## Consecuencias

- No «optimizar» el CV enviado reemplazándolo por una referencia a la versión: es deliberado.
- La versión puede registrar en cuántas postulaciones se usó; cada postulación sabe exactamente qué se envió.

## Ajuste (2026-11-04): el CV de la postulación es opcional

El tablero de postulaciones es un panel de seguimiento: el usuario registra ahí todas sus postulaciones, las haga con Apply Lane o no. Por eso adjuntar un CV es opcional en cualquier postulación. Hay tres casos:

- **Adjunta una versión de CV**: se guarda el CV enviado como copia inmutable de la versión, como dice este ADR.
- **Adjunta el PDF que mandó**: el archivo se guarda tal cual y también es inmutable, pero no es una versión de CV.
- **No adjunta nada**: la postulación queda «sin CV enviado».

Lo que no cambia: toda postulación tiene una oferta, que puede ser mínima (el usuario completa empresa y puesto, y la oferta se crea por debajo), y sigue sin existir «Pendiente de aplicar».

El adjunto se puede agregar, reemplazar o quitar cuando el usuario quiera, y cada cambio queda en el historial de la postulación. Lo que se mantiene de este ADR es que cada adjunto es una copia congelada: editar la versión de CV después no cambia el CV ya adjunto; para actualizarlo, se adjunta otro.

Consecuencias: solo las postulaciones con una versión de CV adjunta cuentan en las respuestas por versión (métrica 4), y cuentan con la versión adjunta al momento de calcularla. Como el usuario puede reemplazar el adjunto, la métrica refleja lo que él dice que envió, no un registro que la app garantice. Todas las postulaciones cuentan en el tablero y en las postulaciones por semana.
