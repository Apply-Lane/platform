import type { ReactNode } from 'react';

/** El estilo de todo control de texto o selección. */
export const control =
  'w-full min-w-0 rounded-r12 border border-border-primary bg-surface-secondary px-100 py-75 body-6 text-text-primary ' +
  'placeholder:text-text-tertiary focus-ring transition-[background-color,border-color] duration-[var(--dur-color)] ' +
  'ease-brand hover:bg-surface-secondary-hover aria-invalid:border-text-error aria-invalid:data-warning:border-text-warning disabled:cursor-not-allowed disabled:text-text-disabled disabled:placeholder:text-text-disabled';

export function FieldLabel({
  htmlFor,
  optional,
  hidden,
  children,
}: {
  htmlFor: string;
  optional?: boolean;
  hidden?: boolean;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className={hidden ? 'sr-only' : 'title-4 whitespace-nowrap text-text-primary'}>
      {children}
      {optional && <span className="body-6 text-text-tertiary"> (opcional)</span>}
    </label>
  );
}
