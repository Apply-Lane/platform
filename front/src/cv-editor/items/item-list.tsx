'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '@/shell/icons';
import { Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import { afterPress } from '../after-press';
import { useEditor } from '../editor-context';
import { FreshContext } from './fresh-context';
import { scrollerOf } from './scroller';
import { clearSlide, positionsOf, slideFrom } from './slide';
import { useDrag } from './use-drag';

export interface ItemActions<Item> {
  index: number;
  change: (update: (item: Item) => Item) => void;
  /** Pone varios en su lugar y deja el cursor en el último, en esa posición del texto. */
  replaceWith: (items: Item[], caret: number) => void;
  /** Pone uno en lugar de este y del anterior, con el cursor en esa posición del texto. */
  joinPrevious: (joined: Item, caret: number) => void;
}

interface ItemListProps<Item extends { id: string }> {
  /** Cómo se llama un elemento, en singular y en minúscula: «puesto». */
  noun: string;
  items: Item[];
  onChange: (update: (items: Item[]) => Item[]) => void;
  /** Un elemento nuevo y vacío, con su `id`. */
  create: () => Item;
  /** Dónde va uno nuevo: `start` en las que van de lo más reciente a lo más antiguo. */
  addAt?: 'start' | 'end';
  /** Qué se pregunta antes de borrar un elemento. Sin nada que preguntar, se borra directo. */
  confirmRemoval?: (item: Item) => { title: string; text: string } | undefined;
  /** Para una lista dentro de un elemento de otra. */
  nested?: boolean;
  /** Todo en un renglón, para elementos cortos: el campo va entre la manija y los botones. */
  inline?: boolean;
  children: (item: Item, actions: ItemActions<Item>) => ReactNode;
}

/** Una lista de elementos del CV: agregar, reordenar con botones o arrastrando y borrar. `children` son los campos. */
export function ItemList<Item extends { id: string }>({
  noun,
  items,
  onChange,
  create,
  addAt = 'end',
  confirmRemoval,
  nested,
  inline,
  children,
}: ItemListProps<Item>) {
  const { history } = useEditor().session;
  const list = useRef<HTMLOListElement>(null);
  const addButton = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const [fresh, setFresh] = useState<string>();
  const [removing, setRemoving] = useState<{ item: Item; number: number; title: string; text: string }>();
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 });
  const afterRender = useRef<() => void>(undefined);
  const startDrag = useDrag(list, (from, to) => move(from, to));

  // Mover un elemento en el DOM le saca el foco: se le devuelve con la lista ya en su orden nuevo.
  useLayoutEffect(() => {
    afterRender.current?.();
    afterRender.current = undefined;
  }, [items]);

  const announce = (text: string) => setAnnouncement(({ count }) => ({ text, count: count + 1 }));
  const Noun = noun[0]!.toUpperCase() + noun.slice(1);
  const find = <Found extends HTMLElement>(id: string, selector: string) =>
    list.current?.querySelector<Found>(`:scope > [data-item="${id}"] ${selector}`);

  function add() {
    const item = create();
    setFresh(item.id);
    afterRender.current = () => find(item.id, FIELD)?.focus();
    onChange((current) => (addAt === 'start' ? [item, ...current] : [...current, item]));
  }

  /** `focus` es el control que se usó. Sin él, el foco va al elemento. */
  function move(from: number, to: number, focus?: string) {
    const element = list.current!.children[from] as HTMLElement;
    const before = positionsOf(list.current!);
    const settle = () => {
      ((focus && element.querySelector<HTMLElement>(focus)) || element).focus({ preventScroll: true });
      // Con el corrimiento del arrastre todavía puesto, mediría mal y la página se iría a otro lado.
      clearSlide(list.current!);
      keepInView(element, before.get(element)!);
      slideFrom(before, list.current!);
    };
    if (from === to) return settle();
    const { id } = items[from]!;
    afterRender.current = settle;
    announce(`${Noun} en la posición ${to + 1} de ${items.length}.`);
    onChange((current) => {
      const item = current.find((candidate) => candidate.id === id);
      return item ? current.filter((candidate) => candidate !== item).toSpliced(to, 0, item) : current;
    });
    history.moved(id);
  }

  function remove({ id }: Item, number: number) {
    const left = items.length - 1;
    const next = items[number] ?? items[number - 2];
    setRemoving(undefined);
    announce(`Borraste ${noun} ${number}. ${left === 1 ? 'Queda 1' : `Quedan ${left}`}.`);
    afterRender.current = () => {
      const target = next ? find(next.id, '')! : addButton.current?.querySelector('button');
      target?.focus();
    };
    onChange((current) => current.filter((item) => item.id !== id));
  }

  /** `index` es el primero de los `count` que se cambian por los otros. */
  function replace(index: number, count: number, replacements: Item[], caret: number) {
    const replaced = items.slice(index, index + count).map(({ id }) => id);
    afterRender.current = () => {
      const field = find<HTMLTextAreaElement>(replacements.at(-1)!.id, FIELD);
      field?.focus();
      field?.setSelectionRange(caret, caret);
    };
    onChange((current) =>
      current.flatMap((item) => {
        if (item.id === replaced[0]) return replacements;
        return replaced.includes(item.id) ? [] : [item];
      }),
    );
  }

  const addNew = (
    <div ref={addButton}>
      <Button variant="secondary" onClick={add}>
        <Icon name="plus" size={16} />
        Agregar {noun}
      </Button>
    </div>
  );

  return (
    <div className={`flex flex-col ${nested ? 'gap-75' : 'gap-200'}`}>
      {addAt === 'start' && addNew}
      <ol
        ref={list}
        role="list"
        className={`flex flex-col empty:hidden ${inline ? 'gap-25' : nested ? 'gap-75' : 'gap-200'}`}
      >
        {items.map((item, index) => {
          const number = index + 1;
          const Label = nested ? 'span' : 'h3';
          const fields = (
            <FreshContext value={item.id === fresh}>
              {children(item, {
                index,
                change: (update) =>
                  onChange((current) => current.map((other) => (other.id === item.id ? update(other) : other))),
                replaceWith: (replacements, caret) => replace(index, 1, replacements, caret),
                joinPrevious: (joined, caret) => replace(index - 1, 2, [joined], caret),
              })}
            </FreshContext>
          );
          return (
            <li
              key={item.id}
              data-item={item.id}
              aria-labelledby={`${labelId}-${item.id}`}
              tabIndex={-1}
              onBlur={({ currentTarget, relatedTarget }) => {
                if (item.id !== fresh || currentTarget.contains(relatedTarget)) return;
                // Para entonces, el clic puede haber agregado otro.
                afterPress(() => setFresh((current) => (current === item.id ? undefined : current)));
              }}
              className={`relative flex scroll-mt-[140px] flex-col rounded-r12 bg-surface-primary focus-ring data-dragging:z-[1] data-dragging:shadow-float ${
                nested ? 'gap-25' : 'gap-200 border border-border-primary p-100'
              }`}
            >
              <div className={`flex gap-25 ${inline ? 'items-start' : 'items-center'}`}>
                {items.length > 1 && (
                  <span
                    data-drag-handle
                    aria-hidden="true"
                    onPointerDown={(event) => startDrag(event, index)}
                    className="-ml-100 flex size-[44px] shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-icon-subtle transition-[background-color] duration-[var(--dur-color)] ease-brand select-none hover:bg-surface-secondary-hover active:cursor-grabbing"
                  >
                    <Icon name="drag" size={16} />
                  </span>
                )}
                <Label
                  id={`${labelId}-${item.id}`}
                  className={
                    inline
                      ? 'sr-only'
                      : `mr-auto ${nested ? 'caption-4 text-text-tertiary' : 'title-4 text-text-primary'}`
                  }
                >
                  {Noun} {number}
                </Label>
                {/* Los botones miden 4 px más que el campo. */}
                {inline && <div className="flex min-w-0 flex-1 py-25">{fields}</div>}
                {items.length > 1 && (
                  <>
                    <ItemButton
                      icon="arrow-up"
                      label={`Subir ${noun} ${number}`}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1, '[data-icon="arrow-up"]')}
                    />
                    <ItemButton
                      icon="arrow-down"
                      label={`Bajar ${noun} ${number}`}
                      disabled={number === items.length}
                      onClick={() => move(index, index + 1, '[data-icon="arrow-down"]')}
                    />
                  </>
                )}
                <ItemButton
                  icon="trash"
                  label={`Borrar ${noun} ${number}`}
                  onClick={() => {
                    const question = confirmRemoval?.(item);
                    if (question) setRemoving({ item, number, ...question });
                    else remove(item, number);
                  }}
                />
              </div>
              {!inline && fields}
            </li>
          );
        })}
      </ol>
      <p role="status" className="sr-only">
        {/* Con otra `key` es un nodo nuevo: el mismo texto dos veces seguidas se anuncia las dos. */}
        <span key={announcement.count}>{announcement.text}</span>
      </p>
      {addAt === 'end' && addNew}
      {removing && (
        <ConfirmDialog
          title={removing.title}
          text={removing.text}
          action={`Borrar ${noun}`}
          onConfirm={() => remove(removing.item, removing.number)}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </div>
  );
}

const FIELD = ':is(input, textarea)';

/** `aria-disabled` y no `disabled`: al llegar a la punta, el botón que se está usando no pierde el foco. */
function ItemButton({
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
      className="flex size-[44px] shrink-0 items-center justify-center rounded-full text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand not-aria-disabled:hover:bg-surface-secondary-hover not-aria-disabled:active:scale-[.98] aria-disabled:cursor-not-allowed aria-disabled:text-text-disabled"
    >
      <Icon name={icon} size={16} />
    </button>
  );
}

/** Si al moverse el elemento quedó fuera de la vista, la página lo acompaña: el botón sigue bajo el puntero. */
function keepInView(element: HTMLElement, previousTop: number) {
  const { top } = element.getBoundingClientRect();
  const scroller = scrollerOf(element);
  const visible = scroller.visible();
  if (top < visible.top || top > visible.bottom - 100) scroller.scrollBy(top - previousTop);
}
