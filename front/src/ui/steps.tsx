/** Los tres pasos de primer uso (Figma: «CVs base · primer uso», bloque Pasos). */
const steps = [
  { title: 'Cargá un CV base', text: 'Con eso ya podés editarlo y exportarlo a PDF.' },
  { title: 'Configurá tu LLM', text: 'Claude, OpenAI u Ollama, con tu clave. Ir a Cuenta.' },
  { title: 'Pegá una oferta', text: 'El análisis compara los dos y te propone cambios, uno por uno.' },
];

export function FirstUseSteps() {
  return (
    <ol className="flex w-full gap-300">
      {steps.map((step, index) => (
        <li
          key={step.title}
          className="flex min-w-0 flex-1 flex-col gap-75 rounded-r16 border border-border-primary bg-surface-primary p-300"
        >
          <span className="caption-5 text-text-tertiary">Paso {index + 1}</span>
          <h3 className="title-2 text-text-primary">{step.title}</h3>
          <p className="body-6 text-text-tertiary">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
