'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from './button';
import { InlineError } from './inline-error';

/** Para la parte de una pantalla que no cargó: el resto sigue a la vista. */
export function LoadError({ message }: { message: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col items-start gap-200 rounded-r16 border border-border-primary bg-surface-primary p-300">
      <InlineError>{message}</InlineError>
      <Button variant="secondary" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        Reintentar
      </Button>
    </div>
  );
}
