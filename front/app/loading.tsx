import { Skeleton } from '@/ui/skeleton';

/**
 * Carga de cualquier pantalla: skeleton con la forma de una página (título,
 * bajada y bloque de contenido), dentro del shell. Una pantalla con otro
 * layout define su propio `loading.tsx` con la misma pieza `Skeleton`.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Cargando" className="flex flex-col gap-300">
      <div className="flex flex-col gap-50">
        <Skeleton className="h-500 w-[240px] rounded-r8" />
        <Skeleton className="h-[20px] w-[420px] max-w-full rounded-r4" />
      </div>
      <Skeleton className="h-[272px] w-full rounded-r16" />
    </div>
  );
}
