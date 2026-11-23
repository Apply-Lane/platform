import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';

type Variant = 'primary' | 'secondary';

const base =
  'inline-flex items-center justify-center gap-75 rounded-full px-100 py-75 button-md whitespace-nowrap focus-ring ' +
  'transition-[background-color,scale] duration-[var(--dur-color)] ease-brand enabled:active:scale-[.98] ' +
  'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-tertiary disabled:text-text-disabled';

const variants: Record<Variant, string> = {
  primary:
    'bg-action-primary text-text-on-accent enabled:hover:bg-action-primary-hover enabled:active:bg-action-primary-click',
  secondary:
    'border border-border-primary bg-surface-secondary text-text-primary enabled:hover:bg-surface-secondary-hover',
};

/** Botón (Figma: Button). Un primario por vista; secundario para acciones de apoyo. */
export function Button({
  variant = 'primary',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={`${base} ${variants[variant]}`} {...props} />;
}

const linkBase =
  'inline-flex items-center justify-center gap-75 rounded-full px-100 py-75 button-md whitespace-nowrap focus-ring ' +
  'transition-[background-color,scale] duration-[var(--dur-color)] ease-brand active:scale-[.98]';

const linkVariants: Record<Variant, string> = {
  primary: 'bg-action-primary text-text-on-accent hover:bg-action-primary-hover active:bg-action-primary-click',
  secondary: 'border border-border-primary bg-surface-secondary text-text-primary hover:bg-surface-secondary-hover',
};

/** Un link con el aspecto de Button, para las acciones que navegan. */
export function ButtonLink({ variant = 'primary', ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${linkBase} ${linkVariants[variant]}`} {...props} />;
}

// [PRUEBA #56] cambio en front/src sin efecto, para el chequeo de evidencia.
