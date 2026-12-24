'use client';

import { useEffect, useEffectEvent, useId, useState } from 'react';
import type { Language } from '@/api/client';
import { Icon } from '@/shell/icons';
import { control } from '@/ui/field';
import { afterPress } from '../after-press';
import { useEditor, type FieldProblem } from '../editor-context';
import { FieldProblemText } from '../field-problem-text';

/** Los mismos que usa el papel (`back/src/cv/template/dates.ts`). */
const MONTHS: Record<Language, string[]> = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** Qué decir si el back avisa de un año imposible. */
export const OUT_OF_RANGE = 'El año está fuera de rango. Revisalo.';

interface Draft {
  month: string;
  year: string;
}

function parse(date: string | null | undefined): Draft {
  const [year = '', month = ''] = date?.split('-') ?? [];
  return { month, year };
}

const format = ({ month, year }: Draft) => (month ? `${year}-${month}` : year) || undefined;

function written(date: string, language: Language): string {
  const { month, year } = parse(date);
  return month ? `${MONTHS[language][Number(month) - 1]} ${year}` : year;
}

/** Qué le falta a una fecha a medio escribir. El back no guarda un documento con una así. */
function incomplete({ month, year }: Draft): string | undefined {
  if (year ? year.length === 4 : !month) return undefined;
  return year ? 'El año lleva cuatro números.' : 'Falta el año.';
}

/**
 * Una fecha del CV (`YYYY` o `YYYY-MM`): mes opcional, en el idioma del CV, y año. A medio escribir queda en el campo, y
 * en el documento sigue la última completa.
 */
export function DateField({
  path,
  label,
  name,
  value,
  onChange,
  disabled,
  problem,
}: {
  /** Dónde está en el documento: `experience.0.dates.start`. */
  path: string;
  label: string;
  /** Para nombrar los dos controles: «de inicio» da «Mes de inicio» y «Año de inicio». */
  name: string;
  value: string | null | undefined;
  /** Sin fecha si se vaciaron el mes y el año. */
  onChange: (date: string | undefined) => void;
  disabled?: boolean;
  problem?: FieldProblem;
}) {
  const id = useId();
  const { language, ready, session } = useEditor();
  const [typed, setTyped] = useState<{ draft: Draft; over: typeof value; left: boolean }>();
  // El documento también cambia por otro lado, como al descartar: lo que estaba a medio escribir ya no vale.
  if (typed && typed.over !== value) setTyped(undefined);
  const draft = typed?.draft ?? parse(value);
  const unfinished = incomplete(draft);
  const isUnfinished = unfinished !== undefined;
  // El documento no la tiene: sin esto, «Deshacer» la saltearía.
  const trackUnfinished = useEffectEvent(() => {
    const part = draft.year === parse(value).year ? 'month' : 'year';
    return session.history.unfinished(`${path}.${part}`, () => setTyped(undefined));
  });
  useEffect(() => (isUnfinished ? trackUnfinished() : undefined), [isUnfinished]);

  const kept = value ? ` Mientras tanto queda ${written(value, language)}.` : '';
  // Mientras se escribe por primera vez no se avisa. Desde que se sale del campo, hasta que la fecha esté completa.
  const left = typed?.left ? { message: unfinished + kept, isSaved: false } : undefined;
  const shown = unfinished ? left : problem;
  const shared = {
    disabled: disabled || !ready,
    'aria-invalid': shown ? true : undefined,
    'data-warning': shown?.isSaved || undefined,
    'aria-describedby': shown ? `${id}-problem` : undefined,
  };

  function change(next: Draft) {
    if (incomplete(next)) return setTyped({ draft: next, over: value, left: typed?.left ?? false });
    setTyped(undefined);
    const date = format(next);
    if (date !== (value || undefined)) onChange(date);
  }

  return (
    <fieldset
      data-path={path}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (currentTarget.contains(relatedTarget)) return;
        afterPress(() => setTyped((current) => current && { ...current, left: true }));
      }}
      className="flex min-w-0 flex-1 basis-[160px] flex-col gap-50"
    >
      <legend className="mb-50 title-4 text-text-primary">{label}</legend>
      <div className="flex gap-50">
        <span className="relative block min-w-0 flex-1">
          <select
            {...shared}
            data-path={`${path}.month`}
            aria-label={`Mes ${name}`}
            value={draft.month}
            onChange={({ target }) => change({ ...draft, month: target.value })}
            className={`${control} h-500 cursor-pointer appearance-none pr-300`}
          >
            <option value="">Sin mes</option>
            {MONTHS[language].map((month, index) => (
              <option key={month} value={String(index + 1).padStart(2, '0')} lang={language}>
                {month}
              </option>
            ))}
          </select>
          <Icon
            name="caret"
            size={16}
            className="pointer-events-none absolute top-1/2 right-75 -translate-y-1/2 text-icon-default"
          />
        </span>
        <input
          {...shared}
          data-path={`${path}.year`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`Año ${name}`}
          placeholder="Año"
          value={draft.year}
          onChange={({ target }) => change({ ...draft, year: target.value.replace(/\D/g, '').slice(0, 4) })}
          className={`${control} h-500 max-w-[68px] tabular-nums`}
        />
      </div>
      <FieldProblemText id={`${id}-problem`} problem={shown} />
    </fieldset>
  );
}
