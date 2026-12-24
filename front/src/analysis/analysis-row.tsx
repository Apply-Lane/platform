import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Analysis, CvLocation } from '@/api/client';
import { Icon, type IconName } from '@/shell/icons';
import { cvLocationPath } from './paths';
import type { Source } from './sources';
import { fieldLinkText, locationText } from './texts';

type Mark = 'met' | 'failed' | 'notice';

const MARKS: Record<Mark, { icon: IconName; label: string; color: string }> = {
  met: { icon: 'check', label: 'Bien', color: 'bg-status-offer/16 text-status-offer' },
  failed: { icon: 'close', label: 'Para corregir', color: 'bg-status-rejected/16 text-status-rejected' },
  notice: { icon: 'warning', label: 'Para revisar', color: 'bg-status-review/16 text-status-review' },
};

/** Una fila de una categoría: su marca, qué se miró, el resultado y de dónde sale el criterio. */
export function AnalysisRow({
  mark,
  title,
  sources,
  children,
}: {
  /** Un dato que no está ni bien ni mal va sin marca. */
  mark?: Mark;
  title: string;
  sources: Source[];
  children: ReactNode;
}) {
  return (
    <li className="flex gap-100 border-0 border-t border-solid border-border-primary py-200 first:border-t-0 first:pt-0 last:pb-0">
      {mark && (
        <span className={`flex size-[24px] shrink-0 items-center justify-center rounded-full ${MARKS[mark].color}`}>
          <Icon name={MARKS[mark].icon} size={14} />
          <span className="sr-only">{MARKS[mark].label}:</span>
        </span>
      )}
      <div className="flex min-w-0 flex-col gap-50 body-6 wrap-break-word text-text-secondary">
        <h4 className="title-4 text-text-primary">{title}</h4>
        {children}
        <Sources sources={sources} />
      </div>
    </li>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  return (
    <p className="caption-5 text-text-tertiary">
      {sources.length === 1 ? 'Fuente: ' : 'Fuentes: '}
      {sources.map(({ name, url }, index) => (
        <span key={url}>
          {index > 0 && ', '}
          <a href={url} target="_blank" rel="noreferrer" className="rounded-r4 underline underline-offset-2 focus-ring">
            {name}
          </a>
        </span>
      ))}
    </p>
  );
}

/** El link que abre el editor en el elemento. Si se borró después del análisis, queda solo su nombre. */
export function CvLocationLink({
  analysis,
  location,
  text = fieldLinkText(location),
}: {
  analysis: Analysis;
  location: CvLocation;
  text?: string;
}) {
  const href = cvLocationPath(analysis, location);
  if (!href) return <span className="text-text-tertiary">{locationText(location)}. Ya no está en el CV.</span>;
  return (
    <Link href={href} className="self-start rounded-r4 text-text-primary underline underline-offset-2 focus-ring">
      {text}
    </Link>
  );
}
