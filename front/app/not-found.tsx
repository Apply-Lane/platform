import { ButtonLink } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';

export const metadata = { title: 'No encontrado · Apply Lane' };

/** Página de «no encontrado»: una ruta que no existe o un recurso que el back no encontró. */
export default function NotFound() {
  return (
    <EmptyState
      headingLevel={1}
      icon="compass"
      title="Esta página no existe"
      text="Puede que el enlace esté mal escrito o que lo que buscabas se haya borrado."
      actions={
        <ButtonLink variant="secondary" href="/">
          Ir al inicio
        </ButtonLink>
      }
    />
  );
}
