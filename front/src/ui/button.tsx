import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';

type Variant = 'primary' | 'secondary';
type ButtonVariant = Variant | 'danger';

const base =
  'inline-flex items-center justify-center gap-75 rounded-full px-100 py-75 button-md whitespace-nowrap focus-ring ' +
  'transition-[background-color,scale] duration-[var(--dur-color)] ease-brand enabled:active:scale-[.98] ' +
  'disabled:cursor-not-allowed disabled:text-text-disabled aria-disabled:pointer-events-none';

// Sin poder usarse, ninguno pesa más que activo: el que no tiene fondo sigue sin tenerlo.
const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-action-primary text-text-on-accent enabled:hover:bg-action-primary-hover enabled:active:bg-action-primary-click ' +
    'disabled:bg-surface-tertiary aria-disabled:bg-surface-tertiary',
  secondary:
    'border border-border-primary bg-surface-secondary text-text-primary enabled:hover:bg-surface-secondary-hover ' +
    'disabled:border-transparent aria-disabled:border-transparent',
  danger:
    'border border-text-error bg-transparent text-text-error enabled:hover:bg-surface-secondary ' +
    'disabled:border-border-primary aria-disabled:border-border-primary',
};

/**
 * `busy`: está haciendo lo suyo, y su texto, que dice qué, se lee. `disabled` y `aria-disabled`: no se puede; con
 * `aria-disabled`, como con `busy`, conserva el foco.
 */
export function Button({
  variant = 'primary',
  type = 'button',
  busy,
  'aria-disabled': unavailable,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; busy?: boolean }) {
  const text = busy ? 'aria-disabled:text-text-tertiary' : 'aria-disabled:text-text-disabled';
  return (
    <button
      type={type}
      className={`${base} ${text} ${variants[variant]}`}
      aria-disabled={busy || unavailable || undefined}
      {...props}
    />
  );
}

const linkBase =
  'inline-flex items-center justify-center gap-75 rounded-full px-100 py-75 button-md whitespace-nowrap focus-ring ' +
  'transition-[background-color,scale] duration-[var(--dur-color)] ease-brand active:scale-[.98]';

const linkVariants: Record<Variant, string> = {
  primary: 'bg-action-primary text-text-on-accent hover:bg-action-primary-hover active:bg-action-primary-click',
  secondary: 'border border-border-primary bg-surface-secondary text-text-primary hover:bg-surface-secondary-hover',
};

export function ButtonLink({ variant = 'primary', ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${linkBase} ${linkVariants[variant]}`} {...props} />;
}
