/**
 * Pieza de skeleton (§11): un bloque con la forma de lo que está cargando.
 * El tamaño y el radio los pone quien lo usa, para calcar el layout real.
 * Nunca un spinner.
 */
export function Skeleton({ className }: { className: string }) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />;
}
