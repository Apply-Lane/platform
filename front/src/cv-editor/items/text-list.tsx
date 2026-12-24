'use client';

import { CvTextField } from '../cv-text-field';
import { inserted, splitAt, type Edit, type Selection } from './bullet-text';
import { ItemList } from './item-list';

/** Cuándo un texto pasa a ser varios elementos, y cómo se reparte. `before` y `after` son lo que rodea al cursor. */
export interface SplitRules {
  /** Si lo que se tipeó, dictó o soltó separa un elemento de otro. */
  separates: (typed: string, before: string, after: string) => boolean;
  /** Si lo pegado es una lista. */
  isList: (pasted: string, before: string, after: string) => boolean;
  /** `typed` si no se pegó: puede ser el final de una palabra que ya estaba, como al completarla un teclado de celular. */
  pasteInto: (text: string, pasted: Selection & { text: string; typed?: boolean }) => Edit;
}

/** Lo pegado que pasa de esto, más que un CV entero, no se reparte: miles de elementos congelan la pestaña. */
const LONGEST_SPLIT = 10_000;

type TextItem<Field extends string> = { id: string } & Record<Field, string>;

/**
 * Una lista dentro de un elemento, donde cada uno es un solo texto: se escribe de corrido, sin tocar botones. `field` es
 * dónde está el texto y `path`, dónde está la lista en el documento: `experience.0.bullets`.
 */
export function TextList<Field extends string>({
  noun,
  field,
  path,
  items,
  onChange,
  rules,
  inline,
}: {
  noun: string;
  field: Field;
  path: string;
  items: TextItem<Field>[];
  onChange: (update: (items: TextItem<Field>[]) => TextItem<Field>[]) => void;
  rules: SplitRules;
  inline?: boolean;
}) {
  const write = (item: { id: string }, text: string) => ({ ...item, [field]: text }) as TextItem<Field>;
  const create = () => write({ id: crypto.randomUUID() }, '');
  const Noun = noun[0]!.toUpperCase() + noun.slice(1);

  return (
    <ItemList noun={noun} nested inline={inline} items={items} onChange={onChange} create={create}>
      {(item, { index, change, replaceWith, joinPrevious }) => {
        const text = item[field];
        const previous = items[index - 1];
        const apply = ({ texts, kept, caret }: Edit) => {
          if (texts.length === 1 && texts[0] === text) return;
          replaceWith(
            texts.map((part, position) => write(position === kept ? item : create(), part)),
            caret,
          );
        };

        return (
          <CvTextField
            path={`${path}.${index}.${field}`}
            label={`${Noun} ${index + 1}`}
            hideLabel
            multiline="paragraph"
            value={text}
            onChange={(next, input) => {
              const entered = inserted(text, next, input.selectionEnd ?? next.length);
              const split =
                entered.text.length <= LONGEST_SPLIT &&
                rules.separates(entered.text, text.slice(0, entered.start), text.slice(entered.end));
              if (!split) {
                // El espacio que sigue a una coma cae en un elemento nuevo, todavía vacío.
                if (next.trim() || text) change((current) => write(current, next));
                return;
              }
              const edit =
                entered.text.length === 1 ? splitAt(text, entered) : rules.pasteInto(text, { ...entered, typed: true });
              if (edit) apply(edit);
            }}
            onPaste={(event) => {
              const { selectionStart: start, selectionEnd: end } = event.currentTarget;
              const pasted = event.clipboardData.getData('text');
              if (pasted.length > LONGEST_SPLIT || !rules.isList(pasted, text.slice(0, start!), text.slice(end!)))
                return;
              event.preventDefault();
              apply(rules.pasteInto(text, { start: start!, end: end!, text: pasted }));
            }}
            onKeyDown={(event) => {
              const { selectionStart: start, selectionEnd: end } = event.currentTarget;
              if (event.key !== 'Backspace' || event.nativeEvent.isComposing || start || end || !previous) return;
              event.preventDefault();
              joinPrevious(
                write(previous[field].trim() ? previous : item, previous[field] + text),
                previous[field].length,
              );
            }}
          />
        );
      }}
    </ItemList>
  );
}
