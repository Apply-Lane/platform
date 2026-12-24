'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BaseCvChange, BaseCvSummary } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { useCvSessions } from '@/cv-editor/cv-sessions';
import { editorPath } from '@/cv-editor/save-content';
import { DELETED } from '@/cv-editor/sessions';
import { LANGUAGE_NAMES } from '@/forms/language';
import { LocalDate } from '@/ui/local-date';
import { Skeleton } from '@/ui/skeleton';
import { nameAndLanguage } from './base-cv-form-data';
import { DeleteBaseCvDialog, DuplicateBaseCvDialog, EditBaseCvDialog } from './base-cv-dialogs';
import { BaseCvMenu, type BaseCvAction } from './base-cv-menu';

export interface BaseCvActions {
  update: (id: string, change: BaseCvChange) => Promise<ActionResult<BaseCvSummary>>;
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

  /** Cierra ese diálogo y no otro: el navegador pudo cerrarlo mientras esperaba, y ahora puede haber otro abierto. */
  function close(dialog: typeof asked, focus?: typeof focusNext.current) {
    focusNext.current = focus;
    setAsked((current) => (current === dialog ? undefined : current));
  }

  function dialogFor(own: NonNullable<typeof asked>) {
    const { action, cv, index } = own;
    const { id } = cv;
    const removed = { id, removedFrom: index };

    // Si la tarjeta sigue en la lista, el navegador le devuelve el foco a su menú.
    const onCancel = () => close(own, baseCvs.some((listed) => listed.id === id) ? undefined : removed);

    if (action === 'edit') {
      const update = (form: FormData) => {
        const change = changeOf(cv, form);
        const apply = change.language ? sessions.changeLanguage : sessions.rename;
        return explain(apply(id, () => actions.update(id, change)));
      };
      return (
        <EditBaseCvDialog
          baseCv={cv}
          before={(form) => (changeOf(cv, form).language ? sessions.whenSaved(id) : undefined)}
          action={update}
          onDone={() => close(own, { id })}
          onCancel={onCancel}
        />
      );
    }
    if (action === 'duplicate') {
      return (
        <DuplicateBaseCvDialog
          baseCv={cv}
          before={() => sessions.whenSaved(id)}
          action={(form) => explain(actions.duplicate(id, form))}
          onDone={(created) => close(own, { id: created.id })}
          onCancel={onCancel}
        />
      );
    }
    const remove = () => sessions.remove(id, () => actions.remove(id));
    return <DeleteBaseCvDialog baseCv={cv} action={remove} onDone={() => close(own, removed)} onCancel={onCancel} />;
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

/** Solo lo que el usuario cambió: el resto de lo que muestra el diálogo puede ser viejo. */
function changeOf(cv: BaseCvSummary, form: FormData): BaseCvChange {
  const { name, language } = nameAndLanguage(form);
  return { ...(name !== cv.name && { name }), ...(language !== cv.language && { language }) };
}

async function explain<T>(change: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const result = await change;
  if (result.ok || result.error.code !== 'not_found') return result;
  return { ok: false, error: DELETED };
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
