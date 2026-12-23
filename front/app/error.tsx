'use client';

import { Button } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <EmptyState
      headingLevel={1}
      icon="warning"
      title="No pudimos cargar esta pantalla"
      text="Puede ser algo momentáneo. Probá de nuevo; si sigue igual, revisá que Apply Lane esté levantado."
      actions={
        <Button variant="secondary" onClick={() => retry()}>
          Reintentar
        </Button>
      }
    />
  );
}
