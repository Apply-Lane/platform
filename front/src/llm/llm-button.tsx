import Link from 'next/link';
import { useId, type ComponentProps } from 'react';
import { Button } from '@/ui/button';
import { LLM_SETTINGS_PATH } from './provider';

export function LlmNotConfigured({ id }: { id?: string }) {
  return (
    <p id={id} className="body-6 text-text-tertiary">
      No hay un LLM configurado.{' '}
      <Link href={LLM_SETTINGS_PATH} className="rounded-r4 text-text-primary underline underline-offset-2 focus-ring">
        Configurar LLM
      </Link>
    </p>
  );
}

/** El botón de una acción que usa el LLM. Sin configurar se ve igual, deshabilitado: nunca se oculta. */
export function LlmButton({ configured, disabled, ...props }: ComponentProps<typeof Button> & { configured: boolean }) {
  const id = useId();
  if (configured) return <Button disabled={disabled} {...props} />;
  return (
    <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
      <Button {...props} disabled aria-describedby={id} />
      <LlmNotConfigured id={id} />
    </div>
  );
}
