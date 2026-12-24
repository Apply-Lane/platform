/** Dice solo lo que ya se envía. Cada ticket que manda algo más al proveedor suma su línea acá. */
export function LlmPrivacy() {
  return (
    <section aria-labelledby="llm-privacy" className="flex flex-col gap-75 card">
      <h2 id="llm-privacy" className="title-2 text-text-primary">
        Qué se le envía a Claude
      </h2>
      <p className="body-6 max-w-[640px] text-pretty text-text-secondary">
        Al probar la conexión o guardar, solo tu API key, para pedirle a Claude la lista de modelos. La key queda
        guardada en esta máquina, cifrada.
      </p>
    </section>
  );
}
