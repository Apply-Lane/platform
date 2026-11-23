# Funcionalidades nuevas propuestas por el equipo

| | |
|---|---|
| **Estado** | Post-MVP (decisión del equipo, 2026-11-04). No entran en ninguna etapa del MVP; sus spikes también van después. |
| **Fecha** | 2026-11-04 |
| **Origen** | Propuestas del equipo después de cerrar el alcance. |

Vocabulario según [GLOSSARY.md](../../../GLOSSARY.md). Los términos nuevos (perfil de búsqueda, oportunidad) están marcados «a confirmar» en el glosario.

| Funcionalidad | Dónde caería | Pregunta | Spike |
|---|---|---|---|
| Perfil de búsqueda | Post-MVP | [#31](../preguntas-abiertas.md) | S11 |
| Panel de oportunidades | Post-MVP | — | S11 |
| Búsqueda automática de ofertas | Post-MVP | [#32](../preguntas-abiertas.md) | S11 |

## 1. Perfil de búsqueda

El usuario indica en qué momento de su búsqueda está (pasantía sin experiencia laboral, junior, semi-senior), su rubro y qué busca, y su orientación (más técnica o más social). El análisis y las sugerencias se adaptan a ese perfil.

**Por qué**: los pasantes son público central (§1 del alcance). Un análisis pensado para quien ya trabajó les marca como faltante algo que todavía no pueden tener, y no aprovecha lo que sí tienen: proyectos, formación, actividades, hackatones, ayudantías.

### User stories

1. Como pasante sin experiencia laboral, quiero indicarlo en mi perfil de búsqueda, para que el análisis no me descuente la falta de experiencia.
2. Como pasante, quiero que las sugerencias pongan en valor mis proyectos, mi formación y mis actividades, para que mi CV compita aunque no tenga empleos.
3. Como usuario, quiero indicar si mi perfil es más técnico o más social, para que el resumen y el orden de las secciones lo reflejen.
4. Como usuario, quiero cambiar mi perfil de búsqueda cuando paso de buscar pasantía a buscar un puesto junior.
5. Como usuario con experiencia laboral que busca pasantía, quiero que esa experiencia sume, aunque no sea obligatoria.

### Criterios de aceptación (borrador)

- [ ] El usuario elige el nivel (pasantía sin experiencia, junior, semi-senior) y la orientación; por defecto se le pregunta al crear el primer CV base.
- [ ] Con «pasantía sin experiencia», la experiencia laboral no aparece como requisito no cubierto salvo que la oferta la exija de forma explícita; si la oferta la exige, el análisis lo dice sin culpar al usuario.
- [ ] Con «pasantía sin experiencia», las sugerencias priorizan proyectos, educación, skills y actividades, y pueden proponer reordenar secciones (por ejemplo, proyectos antes que experiencia).
- [ ] Si el usuario tiene experiencia laboral, el análisis la usa como evidencia igual que en cualquier perfil.
- [ ] El perfil de búsqueda nunca hace que la IA invente contenido (anti-objetivo 1).
- [ ] El análisis guardado registra con qué perfil de búsqueda se hizo.

### Preguntas para decidir

- Decidido: post-MVP ([pregunta #31](../preguntas-abiertas.md)). Mientras tanto, el análisis del MVP se prueba también con CVs sin experiencia laboral (spike S6), porque los pasantes son público central.
- ¿El perfil es de la cuenta o de cada CV base? Un usuario puede buscar pasantía en data y junior en backend a la vez.
- ¿La orientación técnica o social es una opción cerrada o texto libre?

## 2. Panel de oportunidades

Un panel que, según el perfil de búsqueda, los CVs y las ofertas que el usuario carga, propone oportunidades para sumar valor al CV: cursos, certificaciones, hackatones, actividades, becas y programas de pasantías. Varía según cada usuario.

**Por qué**: cuando el análisis muestra requisitos no cubiertos que se repiten entre ofertas, el siguiente paso natural es cómo cubrirlos. Para un pasante, una certificación o un hackatón puede ser la evidencia que falta.

**Límites con lo decidido**: el alcance dice que el MVP no es un job board ni recomienda ofertas (§3). Esto es post-MVP. Se apoya en integraciones (LinkedIn, GitHub y otras fuentes), que tampoco entran en el MVP.

### User stories

1. Como usuario, quiero ver qué requisitos no cubiertos se repiten en las ofertas que cargué, para saber qué me conviene aprender.
2. Como usuario, quiero que la plataforma me proponga cursos, certificaciones, hackatones o actividades que cubran esos requisitos, para mejorar mi CV con algo real.
3. Como usuario, quiero que las propuestas tengan en cuenta mi perfil de búsqueda y mi rubro, para que sean relevantes.
4. Como usuario, quiero marcar una oportunidad como hecha y sumarla a mi CV base, para que cuente como evidencia en los próximos análisis.
5. Como usuario, quiero descartar una oportunidad que no me interesa, para que no vuelva a aparecer.

### Preguntas para decidir

- ¿De dónde salen las oportunidades? Lo responde el spike S11 (fuentes con API o feed, términos de uso, costo).
- ¿Se puede armar una versión mínima sin integraciones, solo con los requisitos no cubiertos que se repiten entre las ofertas del usuario? Esa parte no necesita datos externos.
- ¿Cómo evitar que el panel se convierta en publicidad de cursos? Criterio de relevancia y nada patrocinado sin aviso.

## 3. Búsqueda automática de ofertas

La plataforma busca ofertas por el usuario, según su perfil de búsqueda, y se las propone. El equipo mencionó también que pueda postular por él.

**Límites con lo decidido**:

- Postular por el usuario es un no objetivo explícito del alcance (§3) y va contra el control del usuario sobre lo que se envía. La hipótesis de la [pregunta #32](../preguntas-abiertas.md) separa la búsqueda (post-MVP) de la postulación automática (sigue fuera salvo que el equipo lo reabra).
- La visión y la [pregunta #7](../preguntas-abiertas.md) dicen que LinkedIn no tiene API pública de ofertas y que el scraping viola sus términos. El equipo entiende que podría haber una API pública. El spike S11 lo verifica con la documentación vigente antes de diseñar nada.
- Las ofertas que encuentre la búsqueda son recomendaciones de oferta (glosario), no sugerencias.

### User stories

1. Como usuario, quiero que la plataforma busque ofertas según mi perfil de búsqueda, para no revisar portales todos los días.
2. Como usuario, quiero ver las ofertas encontradas con su fecha de publicación, para postular temprano.
3. Como usuario, quiero guardar una oferta encontrada con un clic y pedir su análisis, para entrar al flujo normal.
4. Como usuario, quiero descartar ofertas que no me interesan, para que la búsqueda aprenda qué no mostrarme.

### Preguntas para decidir

- ¿Qué fuentes de ofertas lo permiten? Spike S11.
- ¿Postular por el usuario se reabre como objetivo? Sigue abierta en la pregunta #32.

## Spike S11: integraciones con LinkedIn, GitHub y fuentes de oportunidades

Es la investigación que necesitan las tres funcionalidades de este documento. No está publicada como issue: se publica cuando el equipo retome las funcionalidades post-MVP. Se hace con la skill `research`, con fuente y fecha de consulta para cada dato, y deja una nota en `docs/research/`.

**Pregunta.** ¿Qué datos se pueden obtener de forma legal y estable de LinkedIn, GitHub y otras fuentes para validar skills, descubrir ofertas, buscar ofertas de forma automática y proponer oportunidades (cursos, certificaciones, hackatones, actividades)?

**Por qué importa.** El alcance y la [pregunta #7](../preguntas-abiertas.md) dicen que LinkedIn no tiene API pública de ofertas y que el scraping viola sus términos. El equipo entiende que podría haberla. Hay que verificarlo con la documentación vigente antes de diseñar la búsqueda automática o el panel de oportunidades.

**Qué hay que averiguar.**

- LinkedIn: qué APIs existen a la fecha, cuáles son públicas y cuáles exigen ser partner; si alguna permite buscar ofertas, leer el perfil del usuario o postular; qué dicen sus términos sobre automatizar búsquedas y postulaciones.
- GitHub: qué datos del usuario sirven para validar skills (lenguajes, repos, contribuciones) y con qué permisos.
- Otras fuentes de ofertas con API o feed (por ejemplo, portales de empleo de la región y páginas de ATS).
- Fuentes de oportunidades con API o feed: cursos, certificaciones, hackatones, becas y programas de pasantías.
- Qué cuesta cada una y qué límites de uso tiene.

**Cuándo está terminado.**

- Tabla por fuente: qué datos da, si es pública, qué permisos pide, límites, costo y qué permiten sus términos, con fuente y fecha de consulta.
- Respuesta explícita: ¿hay una API pública de LinkedIn que permita buscar ofertas o postular?
- Recomendación de qué fuentes usar para cada funcionalidad nueva.
