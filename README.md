# Apply Lane

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con inteligencia artificial: adaptar el CV a cada oferta con control total del usuario, centralizar versiones y postulaciones en un solo lugar, y aprender de los resultados.

**Estado:** definición de producto. Todavía no hay código.

## Documentación

- [Alcance del MVP](docs/product/alcance-mvp.md): qué entra, qué no, anti-objetivos, prioridad de construcción y post-MVP. Es el documento vigente.
- [Visión del producto](docs/product/vision.md): problema, propuesta de valor, funcionalidades, integraciones y flujo ideal. Origen de todo; donde difiera del alcance, manda el alcance.
- [Glosario](GLOSSARY.md): vocabulario del dominio.
- [Decisiones (ADR)](docs/adr/): las difíciles de revertir y por qué.
- [Preguntas abiertas](docs/product/preguntas-abiertas.md): las 28 preguntas con las que se definió el MVP, con su decisión. Para sumar preguntas nuevas.
- [Investigación](docs/research/): notas con fuentes sobre temas puntuales (por ejemplo, qué filtran los ATS).
- [Diseño](docs/design/direccion-de-diseno.md): dirección de diseño, tokens, referencias y la galería de mocks clickeables (`docs/design/mocks/index.html`, se abre desde el clon sin servidor).
- [Documento original en Google Docs](https://docs.google.com/document/d/18FOeUac_fRDOq0wDrjwpegLrU7ado4vsla70Igt0bco/edit): origen histórico de la visión. Desde el 2026-11-01 la fuente de verdad es este repo.

## Cómo trabajamos

- Documentación en español, con nombres de entidades y código en inglés.
- El trabajo se trackea en GitHub Issues de este repo. Cambios por PR a `main`.
- Las decisiones difíciles de revertir se registran como ADR en `docs/adr/`.
- Instrucciones para agentes en [AGENTS.md](AGENTS.md).

## Roadmap de documentación

1. **Base** (hecha, 2026-11-01): visión, glosario inicial y preguntas abiertas.
2. **Mapa de visión completo** (hecha, 2026-11-01): las 28 preguntas decididas, `alcance-mvp.md`, glosario completo y tres ADRs.
3. **Diseño y tickets** (en curso, [issue #2](https://github.com/Apply-Lane/platform/issues/2)): [dirección de diseño](docs/design/direccion-de-diseno.md) y [mocks clickeables](docs/design/mocks/index.html) de las pantallas del MVP (hechos, 2026-11-02); quedan el ADR del stack, los docs por funcionalidad en `docs/product/features/` con user stories y criterios de aceptación, y de ahí los tickets en GitHub Issues.
