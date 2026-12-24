'use client';

import type { CvContent } from '@/api/client';
import { isList, pasteInto } from './bullet-text';
import { TextList } from './text-list';

type Bullets = CvContent['experience'][number]['bullets'];

const RULES = { separates: (typed: string) => typed.includes('\n'), isList, pasteInto };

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
      <TextList noun="bullet" field="text" path={path} items={bullets} onChange={onChange} rules={RULES} />
    </fieldset>
  );
}
