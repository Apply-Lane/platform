'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/shell/icons';
import { useEditor } from '../editor-context';
import { reveal } from '../reveal';
import { NO_HISTORY } from './history';
import { isMac, listenToShortcuts } from './shortcuts';

const LABELS = { undo: 'Deshacer', redo: 'Rehacer' };
const DONE = { undo: 'Se deshizo el último cambio.', redo: 'Se rehizo el cambio.' };
const KEYS = {
  mac: { undo: '⌘Z', redo: '⇧⌘Z' },
  other: { undo: 'Ctrl+Z', redo: 'Ctrl+Shift+Z' },
};

const never = () => () => {};
const platform = () => (isMac() ? 'mac' : 'other');

/** Deshacer y rehacer, con botones y con los atajos del sistema en todo el editor. */
export function UndoButtons() {
  const { history } = useEditor().session;
  const { canUndo, canRedo } = useSyncExternalStore(history.subscribe, history.state, () => NO_HISTORY);
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 });

  const run = useCallback(
    (action: 'undo' | 'redo') => {
      // El foco va a un elemento que puede no estar en la página hasta que React la actualice.
      const affected = flushSync(() => history[action]());
      if (!affected) return;
      setAnnouncement(({ count }) => ({ text: DONE[action], count: count + 1 }));
      reveal(affected.target, affected.caret);
    },
    [history],
  );
  useEffect(() => listenToShortcuts({ run, compose: history.compose }), [run, history]);

  return (
    <div className="flex items-center gap-25">
      <UndoButton action="undo" disabled={!canUndo} onClick={run} />
      <UndoButton action="redo" disabled={!canRedo} onClick={run} />
      <p role="status" className="sr-only">
        {/* Con otra `key` es un nodo nuevo: el mismo texto dos veces seguidas se anuncia las dos. */}
        <span key={announcement.count}>{announcement.text}</span>
      </p>
    </div>
  );
}

function UndoButton({
  action,
  disabled,
  onClick,
}: {
  action: 'undo' | 'redo';
  disabled: boolean;
  onClick: (action: 'undo' | 'redo') => void;
}) {
  // El servidor no sabe en qué sistema se abre.
  const system = useSyncExternalStore(never, platform, () => undefined);
  const keys = system && KEYS[system][action];

  return (
    <button
      type="button"
      title={keys && `${LABELS[action]} (${keys})`}
      disabled={disabled}
      onClick={() => onClick(action)}
      className="flex h-[42px] min-w-[44px] items-center justify-center gap-75 rounded-full px-100 button-sm text-text-primary focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand enabled:hover:bg-surface-secondary-hover enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:text-text-disabled"
    >
      <Icon name={action} size={16} className="shrink-0" />
      <span className="@max-[720px]:sr-only">{LABELS[action]}</span>
      <kbd
        aria-hidden="true"
        className="font-sans caption-4 text-text-tertiary in-disabled:text-text-disabled @max-[720px]:hidden"
      >
        {keys}
      </kbd>
    </button>
  );
}
