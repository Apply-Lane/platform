import Link from 'next/link';
import type { BaseCvSummary } from '@/api/client';
import { LANGUAGE_NAMES } from '@/forms/language';
import { LocalDate } from '@/ui/local-date';
import { Skeleton } from '@/ui/skeleton';

const grid = 'grid gap-300 @min-[600px]:grid-cols-2 @min-[900px]:grid-cols-3';

export function BaseCvList({ baseCvs }: { baseCvs: BaseCvSummary[] }) {
  return (
    <ul aria-label="CVs base" className={grid}>
      {baseCvs.map(({ id, name, language, updatedAt }) => (
        <li
          key={id}
          className="relative flex min-w-0 flex-col gap-75 card transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-primary-hover active:scale-[.98]"
        >
          <h2 className="title-2 wrap-break-word">
            <Link
              href={`/base-cvs/${id}`}
              className="rounded-r4 text-text-primary focus-ring after:absolute after:inset-0"
            >
              {name}
            </Link>
          </h2>
          <p className="body-6 text-text-tertiary">
            {LANGUAGE_NAMES[language]} · Editado el <LocalDate value={updatedAt} format="medium" />
          </p>
        </li>
      ))}
    </ul>
  );
}

export function BaseCvListSkeleton() {
  return (
    <div role="status" aria-label="Cargando CVs base" className={grid}>
      {[1, 2, 3].map((item) => (
        <div key={item} className="flex flex-col gap-100 card">
          <Skeleton className="h-[24px] w-[60%] rounded-r4" />
          <Skeleton className="h-[20px] w-[80%] rounded-r4" />
        </div>
      ))}
    </div>
  );
}
