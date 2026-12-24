'use client';

import type { CvContent } from '@/api/client';
import { CvTextField } from '../cv-text-field';
import { ItemList } from './item-list';
import { splitBullet } from './split-bullet';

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
        {(bullet, { index, change, replaceWith }) => (
          <CvTextField
            path={`${path}.${index}.text`}
            label={`Bullet ${index + 1}`}
            hideLabel
            multiline="paragraph"
            value={bullet.text}
            onChange={(text, field) => {
              const split = splitBullet(bullet.text, text, field.selectionStart ?? text.length);
              if (!split) return change((current) => ({ ...current, text }));
              // El bullet sigue siendo el mismo donde quedó su texto; los demás son nuevos.
              const kept = Math.max(0, split.lines.findIndex(Boolean));
              replaceWith(
                split.lines.map((line, position) => ({ ...(position === kept ? bullet : emptyBullet()), text: line })),
                split.caret,
              );
            }}
          />
        )}
      </ItemList>
    </fieldset>
  );
}
