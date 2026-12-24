'use client';

import type { CvContent } from '@/api/client';
import { CvTextField } from '../cv-text-field';
import { inserted, isList, pasteInto, splitAt, type Edit } from './bullet-text';
import { ItemList } from './item-list';

type Bullets = CvContent['experience'][number]['bullets'];

const emptyBullet = () => ({ id: crypto.randomUUID(), text: '' });

/** Los bullets de un elemento. `path` es dónde están en el documento: `experience.0.bullets`. */
export function BulletList({
  path,
  bullets,
  onChange,
}: {
  path: string;
  bullets: Bullets;
  onChange: (update: (bullets: Bullets) => Bullets) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-50 title-4 text-text-primary">Bullets</legend>
      <ItemList noun="bullet" nested items={bullets} onChange={onChange} create={emptyBullet}>
        {(bullet, { index, change, replaceWith, joinPrevious }) => {
          const apply = ({ texts, kept, caret }: Edit) =>
            replaceWith(
              texts.map((text, position) => ({ ...(position === kept ? bullet : emptyBullet()), text })),
              caret,
            );

          return (
            <CvTextField
              path={`${path}.${index}.text`}
              label={`Bullet ${index + 1}`}
              hideLabel
              multiline="paragraph"
              value={bullet.text}
              onChange={(text, field) => {
                const entered = inserted(bullet.text, text, field.selectionEnd ?? text.length);
                if (!entered.text.includes('\n')) return change((current) => ({ ...current, text }));
                const edit = entered.text === '\n' ? splitAt(bullet.text, entered) : pasteInto(bullet.text, entered);
                if (edit) apply(edit);
              }}
              onPaste={(event) => {
                const { selectionStart: start, selectionEnd: end } = event.currentTarget;
                const text = event.clipboardData.getData('text');
                if (!isList(text, bullet.text.slice(0, start!))) return;
                event.preventDefault();
                apply(pasteInto(bullet.text, { start: start!, end: end!, text }));
              }}
              onKeyDown={(event) => {
                const { selectionStart: start, selectionEnd: end } = event.currentTarget;
                const previous = bullets[index - 1];
                if (event.key !== 'Backspace' || event.nativeEvent.isComposing || start || end || !previous) return;
                event.preventDefault();
                joinPrevious(
                  { ...(previous.text.trim() ? previous : bullet), text: previous.text + bullet.text },
                  previous.text.length,
                );
              }}
            />
          );
        }}
      </ItemList>
    </fieldset>
  );
}
