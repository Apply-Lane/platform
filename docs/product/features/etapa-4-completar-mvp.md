# Etapa 4: pregunta de la IA, importación, URL de oferta, cuenta y segundo proveedor

| | |
|---|---|
| **Estado** | Borrador para revisar en equipo. |
| **Fecha** | 2026-11-03 |
| **Alcance** | [§5.1](../alcance-mvp.md#51-cvs-base) (importación), [§5.2](../alcance-mvp.md#52-ofertas) (URL), [§5.4](../alcance-mvp.md#54-sugerencias) (pregunta de la IA), [§5.8](../alcance-mvp.md#58-cuenta-y-datos) (vista de cuenta y exportación), [§5.9](../alcance-mvp.md#59-llm) (segundo proveedor). |
| **ADRs** | [ADR-0001](../../adr/0001-cv-estructurado.md), [ADR-0003](../../adr/0003-llm-intercambiable-local-first.md). |
| **Pantallas** | Editor de contenido con pregunta de la IA (`d-editor`), nueva oferta (`d-oferta`), cuenta (`d-cuenta`). |
| **Depende de** | Etapas 1 a 3. Cada bloque de esta etapa es independiente de los otros. |

## Qué entrega

Completa el MVP. La IA pregunta en lugar de callar cuando falta información, el primer uso no exige tipear todo el CV, una oferta se puede cargar desde su URL cuando funciona, el usuario ve y exporta todo lo que hay en su cuenta, y puede cambiar de proveedor de LLM.

## Fuera de esta etapa

- Integraciones (GitHub, email, LinkedIn), exportación a DOCX, cover letters: post-MVP.

## User stories

### Pregunta de la IA

1. Como usuario, quiero que la IA me pregunte cuando una oferta pide algo que no está en mi CV, para poder aportarlo si lo tengo.
2. Como usuario, quiero que, con mi respuesta, la IA proponga una sugerencia basada solo en lo que dije, para que nada se invente.
3. Como usuario, quiero poder responder «No lo usé» y que no haya sugerencia, para no sentirme forzado.

### Importación de CV

4. Como usuario, quiero importar mi CV actual desde PDF o DOCX, para no tipearlo de cero.
5. Como usuario, quiero revisar y corregir lo extraído antes de guardarlo como CV base, para que nada se cuele mal.

### URL de oferta

6. Como usuario, quiero pegar la URL de una oferta y que la app intente traer el texto, para ahorrar el copiado.
7. Como usuario, quiero que, si no puede, me lo diga y me deje pegar el texto, sin perder lo que hice.

### Cuenta y datos

8. Como usuario, quiero ver todo lo que hay en mi cuenta (CVs base, versiones, ofertas, postulaciones, configuración, métricas), para saber qué guarda la app de mí.
9. Como usuario, quiero exportar todos mis datos en un archivo, para respaldarlos y no perderlos.
10. Como usuario, quiero restaurar mis datos desde ese archivo, para recuperarlos en otra máquina o después de un problema.

### Segundo proveedor de LLM

11. Como usuario, quiero elegir entre al menos dos proveedores de LLM, para usar el que tengo o un modelo local.
12. Como usuario, quiero cambiar de proveedor sin perder nada ni reconfigurar el resto de la app.

## Criterios de aceptación

### Pregunta de la IA

- [ ] Cuando un requisito de la oferta no tiene evidencia en el CV, el análisis puede generar una pregunta de la IA asociada a ese requisito.
- [ ] La pregunta aparece en el editor de contenido como tarjeta distinta de una sugerencia, con campo de respuesta y la opción «No lo usé».
- [ ] Con respuesta, la IA genera una sugerencia que solo usa lo que el usuario respondió y lo que ya está en el CV; la sugerencia sigue el flujo de aceptar, modificar o rechazar.
- [ ] Sin respuesta, o con «No lo usé», no hay sugerencia sobre ese requisito.
- [ ] La pregunta y la respuesta quedan en el historial de la versión.

### Importación de CV

- [ ] Se puede importar un PDF con capa de texto o un DOCX. Un PDF sin capa de texto (imagen) se rechaza con un mensaje que lo explica.
- [ ] La IA extrae el contenido a la estructura tipada del CV (ADR-0001).
- [ ] El usuario revisa lo extraído en el editor de contenido antes de guardar; nada se guarda como CV base sin su confirmación.
- [ ] La extracción no completa campos que el documento no tiene.
- [ ] El archivo original no sale de la máquina salvo hacia el LLM configurado.

### URL de oferta

- [ ] Pegar una URL intenta traer el texto de la oferta; si lo logra, sigue el mismo flujo que pegar el texto.
- [ ] Si falla (página que requiere login, bloqueo, contenido dinámico), se avisa sin culpar al usuario y se ofrece pegar el texto, conservando la URL en la oferta.
- [ ] La URL queda guardada en la oferta como referencia aunque el texto se haya pegado a mano.

### Cuenta y datos

- [ ] La vista de cuenta muestra cantidades y acceso a CVs base, versiones, ofertas, postulaciones, configuración del LLM y métricas.
- [ ] Exportar genera un único archivo con todos los datos de la cuenta, en un formato abierto y documentado. La API key no se incluye salvo que el usuario lo pida explícitamente.
- [ ] Restaurar desde ese archivo recupera todos los datos, incluidos los CVs enviados intactos.
- [ ] Restaurar sobre una cuenta con datos pide confirmación y explica qué pasa con los existentes.

### Segundo proveedor de LLM

- [ ] Hay al menos dos proveedores entre Claude, OpenAI y Ollama.
- [ ] El análisis, las sugerencias, la pregunta de la IA, la extracción de la oferta y la importación de CV funcionan con ambos, con los mismos prompts y formatos de respuesta (ADR-0003, §5.9).
- [ ] Cambiar de proveedor no modifica datos guardados.

## Hipótesis y propuestas a confirmar

- **Hipótesis**: «exportar y respaldar» (§5.8) incluye restaurar. Sin restaurar, el respaldo no evita perder datos.
- **Propuesta**: la pregunta de la IA se genera durante el análisis, junto con las sugerencias. Alternativa: que el usuario la pida desde un requisito no cubierto.
- **Abierta**: si el segundo proveedor es Ollama (local, sin costo, peor calidad) o el otro proveedor pago. Lo define el primero que se elija en la etapa 2.
- **Recordatorio del alcance**: la importación es decisión de Claude, no del equipo; el equipo puede bajarla de prioridad (§5.1).
