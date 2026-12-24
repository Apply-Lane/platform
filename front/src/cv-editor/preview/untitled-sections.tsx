'use client';

import type { CvContent } from '@/api/client';
import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { useEditor } from '../editor-context';
import { reveal } from '../reveal';

type SectionItem = CvContent['customSections'][number]['items'][number];

/** Si con un título saldría algo en el papel. */
const hasContent = ({ title, subtitle, dates, bullets }: SectionItem) =>
  Boolean(dates?.current) ||
  [title, subtitle, dates?.start, dates?.end, ...bullets.map(({ text }) => text)].some((text) => text?.trim());

/** Avisa que hay secciones cargadas que no salen en el papel, porque no tienen título. No frena la exportación. */
export function UntitledSections() {
  const { content, ready } = useEditor();
  const hidden = content.customSections.filter(({ title, items }) => !title.trim() && items.some(hasContent));
  const [first] = hidden;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-200 gap-y-75 not-has-[button]:-mt-100">
      <div className="flex min-w-0 flex-1 basis-[240px] items-center gap-75 body-6 text-text-warning">
        {first && <Icon name="warning" size={16} className="shrink-0" />}
        <p role="status" className="min-w-0">
          {hidden.length === 1 && 'Hay una sección sin título que no sale en el CV.'}
          {hidden.length > 1 && `Hay ${hidden.length} secciones sin título que no salen en el CV.`}
        </p>
      </div>
      {first && (
        <Button
          variant="secondary"
          disabled={!ready}
          onClick={() => reveal(`customSections.${content.customSections.indexOf(first)}.title`)}
        >
          {hidden.length === 1 ? 'Ir a la sección' : 'Ir a la primera'}
        </Button>
      )}
    </div>
  );
}
