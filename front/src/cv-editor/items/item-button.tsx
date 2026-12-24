import { Icon, type IconName } from '@/shell/icons';

/** `aria-disabled` y no `disabled`: al llegar a la punta, el botón que se está usando no pierde el foco. */
export function ItemButton({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-icon={icon}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      className="flex size-[44px] shrink-0 items-center justify-center rounded-full text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand not-aria-disabled:hover:bg-surface-secondary-hover not-aria-disabled:active:scale-[.98] aria-disabled:cursor-not-allowed aria-disabled:bg-surface-tertiary aria-disabled:text-text-disabled"
    >
      <Icon name={icon} size={16} />
    </button>
  );
}
