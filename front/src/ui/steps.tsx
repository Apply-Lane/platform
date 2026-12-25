const steps = [
  { title: 'Cargá un CV base', text: 'Con eso ya podés editarlo y exportarlo a PDF.' },
  {
    title: 'Configurá tu LLM',
    text: 'Es opcional. Con tu plan de ChatGPT o una API key de Claude, los datos de una oferta se completan solos.',
  },
  { title: 'Pegá una oferta', text: 'El análisis te dice si tu CV se lee bien y revisa años, brechas e idioma.' },
];

export function FirstUseSteps() {
  return (
    <ol className="grid gap-300 @min-[640px]:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className="flex min-w-0 flex-col gap-75 card">
          <span className="caption-5 text-text-tertiary">Paso {index + 1}</span>
          <h3 className="title-2 text-text-primary">{step.title}</h3>
          <p className="body-6 text-text-tertiary">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
