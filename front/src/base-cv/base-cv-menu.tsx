'use client';

import { Icon, type IconName } from '@/shell/icons';
import { menuItem, useMenu } from '@/ui/use-menu';

export type BaseCvAction = 'edit' | 'duplicate' | 'delete';

const items: { action: BaseCvAction; label: string; icon: IconName }[] = [
  { action: 'edit', label: 'Cambiar nombre o idioma', icon: 'pencil' },
  { action: 'duplicate', label: 'Duplicar', icon: 'copy' },
  { action: 'delete', label: 'Borrar', icon: 'trash' },
];

export function BaseCvMenu({ name, onChoose }: { name: string; onChoose: (action: BaseCvAction) => void }) {
  const { open, close, buttonProps, menuProps } = useMenu();

  return (
    // `relative` lo pone encima del link del CV, que ocupa toda la tarjeta.
    <div className="relative -my-50 -mr-75 shrink-0">
      <button
        {...buttonProps}
        aria-label={`Más acciones de «${name}»`}
        className="flex size-[36px] items-center justify-center rounded-full text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-tertiary active:scale-[.98] aria-expanded:bg-surface-tertiary"
      >
        <Icon name="more" />
      </button>
      {open && (
        <div
          {...menuProps}
          aria-label={`Acciones de «${name}»`}
          // Debajo de la topbar y encima de las otras tarjetas.
          className="absolute top-full right-0 z-[5] mt-50 flex w-[240px] flex-col gap-25 rounded-r16 p-75 glass"
        >
          {items.map(({ action, label, icon }) => (
            <button
              key={action}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={menuItem}
              onClick={() => {
                // Primero el foco vuelve al botón: ahí lo deja el diálogo al cancelar.
                close();
                onChoose(action);
              }}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
