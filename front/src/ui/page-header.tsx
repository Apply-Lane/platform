/** Título de página (heading-3) con su bajada (Figma: Title block). */
export function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-50">
      <h1 className="heading-3 text-text-primary">{title}</h1>
      <p className="body-6 max-w-[560px] text-text-tertiary">{description}</p>
    </div>
  );
}
