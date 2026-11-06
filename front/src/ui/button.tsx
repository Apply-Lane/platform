import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary';

const base =
  'inline-flex items-center justify-center gap-75 rounded-full px-100 py-75 button-md whitespace-nowrap focus-ring ' +
  'transition-[background-color,transform] duration-[var(--dur-color)] ease-brand enabled:active:scale-[.98] ' +
  'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-tertiary disabled:text-text-disabled';

const variants: Record<Variant, string> = {
  primary: 'bg-action-primary text-text-on-accent enabled:hover:bg-action-primary-hover enabled:active:bg-action-primary-click',
  secondary: 'border border-border-primary bg-surface-secondary text-text-primary enabled:hover:bg-surface-secondary-hover',
};

/** Botón (Figma: Button). Un primario por vista; secundario para acciones de apoyo. */
export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
