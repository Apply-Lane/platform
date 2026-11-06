import type { ReactNode } from 'react';
import type { Section } from '@/shell/sections';
import { Button } from './button';
import { EmptyState } from './empty-state';
import { PageHeader } from './page-header';

/**
 * Página de una sección mientras no tiene contenido: encabezado y estado vacío
 * con la acción siguiente. Las acciones quedan deshabilitadas hasta que el
 * ticket de la sección las implemente.
 */
export function SectionPage({
  section,
  actions,
  children,
}: {
  section: Section;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <PageHeader title={section.label} description={section.description} />
      <EmptyState
        icon={section.icon}
        title={section.empty.title}
        text={section.empty.text}
        actions={actions ?? <Button disabled>{section.primaryAction}</Button>}
      />
      {children}
    </>
  );
}
