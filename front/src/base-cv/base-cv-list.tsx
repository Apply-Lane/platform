'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BaseCvSummary } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { useCvSessions } from '@/cv-editor/cv-sessions';
import { editorPath } from '@/cv-editor/save-content';
import { LANGUAGE_NAMES } from '@/forms/language';
import { LocalDate } from '@/ui/local-date';
import { Skeleton } from '@/ui/skeleton';
import { DeleteBaseCvDialog, DuplicateBaseCvDialog, EditBaseCvDialog } from './base-cv-dialogs';
import { BaseCvMenu, type BaseCvAction } from './base-cv-menu';

export interface BaseCvActions {
  update: (id: string, form: FormData) => Promise<ActionResult<BaseCvSummary>>;
  duplicate: (id: string, form: FormData) => Promise<ActionResult<BaseCvSummary>>;
  remove: (id: string) => Promise<ActionResult<unknown>>;
}

const grid = 'grid gap-300 @min-[600px]:grid-cols-2 @min-[900px]:grid-cols-3';

export function BaseCvList({
  baseCvs,
  actions,
  empty,
}: {
  baseCvs: BaseCvSummary[];
  actions: BaseCvActions;
  /** Va acá adentro para que, al borrar el último, el foco tenga a dónde ir. */
  empty: ReactNode;
}) {
  const sessions = useCvSessions();
  const [asked, setAsked] = useState<{ action: BaseCvAction; cv: BaseCvSummary; index: number }>();
  const region = useRef<HTMLDivElement>(null);
  /** A qué CV darle el foco. Si se borró de la posición `removedFrom`, al que quede en su lugar. */
  const focusNext = useRef<{ id: string; removedFrom?: number }>(undefined);

  // La lista nueva puede llegar antes o después de que se cierre el diálogo, y con él abierto nada recibe el foco.
  useEffect(() => {
    if (!focusNext.current || asked) return;
    const { id, removedFrom } = focusNext.current;
    const listed = baseCvs.findIndex((cv) => cv.id === id);
    const updated = removedFrom === undefined ? listed >= 0 : listed < 0;
    if (!updated) return;
    focusNext.current = undefined;
    const index = Math.max(0, Math.min(removedFrom ?? listed, baseCvs.length - 1));
    region.current!.querySelectorAll('a')[index]?.focus();
  });

  function close(focus?: typeof focusNext.current) {
    focusNext.current = focus;
    setAsked(undefined);
  }

  function dialogFor({ action, cv, index }: NonNullable<typeof asked>) {
    const { id } = cv;
    const removed = { id, removedFrom: index };
    // Si la tarjeta sigue en la lista, el navegador le devuelve el foco a su menú.
    const onCancel = () => close(baseCvs.some((listed) => listed.id === id) ? undefined : removed);

    if (action === 'edit') {
      const update = (form: FormData) => {
        const change = form.get('language') === cv.language ? sessions.rename : sessions.changeLanguage;
        return explain(change(id, () => actions.update(id, form)));
      };
      return <EditBaseCvDialog baseCv={cv} action={update} onDone={() => close({ id })} onCancel={onCancel} />;
    }
    if (action === 'duplicate') {
      const duplicate = (form: FormData) => explain(sessions.whenSaved(id, () => actions.duplicate(id, form)));
      return (
        <DuplicateBaseCvDialog
          baseCv={cv}
          action={duplicate}
          onDone={(created) => close({ id: created.id })}
          onCancel={onCancel}
        />
      );
    }
    const remove = () => sessions.remove(id, () => actions.remove(id));
    return <DeleteBaseCvDialog baseCv={cv} action={remove} onDone={() => close(removed)} onCancel={onCancel} />;
  }

  return (
    <div ref={region}>
      {baseCvs.length === 0 ? (
        empty
      ) : (
        <ul aria-label="CVs base" className={grid}>
          {baseCvs.map((cv, index) => (
            <BaseCvCard key={cv.id} baseCv={cv} onChoose={(action) => setAsked({ action, cv, index })} />
          ))}
        </ul>
      )}
      {asked && dialogFor(asked)}
    </div>
  );
}

function BaseCvCard({
  baseCv: { id, name, language, updatedAt },
  onChoose,
}: {
  baseCv: BaseCvSummary;
  onChoose: (action: BaseCvAction) => void;
}) {
  return (
    <li className="relative flex min-w-0 flex-col gap-75 card transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-primary-hover has-[a:active]:scale-[.98]">
      <div className="flex items-start justify-between gap-100">
        <h2 className="min-w-0 title-2 wrap-break-word">
          <Link href={editorPath(id)} className="rounded-r4 text-text-primary focus-ring after:absolute after:inset-0">
            {name}
          </Link>
        </h2>
        <BaseCvMenu name={name} onChoose={onChoose} />
      </div>
      <p className="body-6 text-text-tertiary">
        {LANGUAGE_NAMES[language]} · Editado el <LocalDate value={updatedAt} format="medium" />
      </p>
    </li>
  );
}

async function explain<T>(change: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const result = await change;
  if (result.ok || result.error.code !== 'not_found') return result;
  return { ok: false, error: { ...result.error, message: 'Este CV ya no existe: se borró en otra pestaña.' } };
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
