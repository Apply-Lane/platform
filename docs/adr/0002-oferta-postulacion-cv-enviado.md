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

## Ajuste (2026-11-04): postulación sin CV enviado

El equipo decidió que registrar una postulación que el usuario ya hizo (antes de usar Apply Lane o por fuera de la app) no exige un CV: si ya se postuló, el CV no es necesario. En ese caso la postulación queda sin CV enviado. Cuando el usuario sí elige una versión de CV, se guarda el CV enviado inmutable como dice este ADR. Sigue sin existir una postulación sin oferta (puede ser una oferta mínima con empresa y puesto) y sigue sin existir «Pendiente de aplicar».

Consecuencia: las postulaciones sin CV enviado no cuentan en las respuestas por versión de CV (métrica 4), que es lo que este ADR protege; sí cuentan en postulaciones por semana y en el tablero.
