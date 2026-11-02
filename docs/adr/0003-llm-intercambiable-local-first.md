---
status: accepted
date: 2026-11-01
---

# El MVP corre local, con el LLM de cada usuario detrás de una interfaz intercambiable

El primer hito es que el equipo use Apply Lane para sus propias postulaciones, sin pagar infraestructura ni asumir el costo del LLM de otros. Decidimos que el MVP corra en la máquina de cada usuario, con sus datos guardados localmente, y que cada uno configure su propio proveedor de LLM y API key (Claude, OpenAI u Ollama para modelos locales). Todo acceso al LLM pasa por una única interfaz interna, de modo que cambiar de proveedor no toca el análisis, las sugerencias ni el editor. Escalar después es desplegar la misma aplicación y decidir quién paga el LLM; no es reescribirla.

## Opciones consideradas

- **Desplegar desde el día 1 con un proveedor fijo pagado por el equipo**: costo y operación antes de validar el producto. Rechazada para el MVP.
- **Solo modelos locales (Ollama) sin APIs pagas**: elimina el costo pero baja la calidad de las sugerencias, que es el núcleo. Rechazada como única opción; queda soportada por la misma interfaz.

## Consecuencias

- Privacidad en el MVP: los CVs no salen de la máquina del usuario salvo hacia el LLM que él mismo eligió. La política de datos formal se escribe antes del primer usuario externo.
- Sin servidor compartido no hace falta login ni multiusuario en el MVP.
- Los prompts y el formato de respuesta deben funcionar con más de un proveedor; no apoyarse en features exclusivas de uno.
