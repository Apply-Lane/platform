/** T10 cambia la segunda línea por el proveedor del LLM. */
export function LocalAccountName({ className }: { className: string }) {
  return (
    <span className={className}>
      <span className="title-4 text-text-primary">Cuenta local</span>
      <span className="caption-5 text-text-tertiary">LLM sin configurar</span>
    </span>
  );
}
