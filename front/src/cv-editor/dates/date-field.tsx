'use client';

import { useId, useState } from 'react';
import type { Language } from '@/api/client';
import { Icon } from '@/shell/icons';
import { control } from '@/ui/field';
import { useEditor } from '../editor-context';

/** Los mismos que usa el papel (`back/src/cv/template/dates.ts`). */
const MONTHS: Record<Language, string[]> = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

interface Draft {
  month: string;
  year: string;
}

const NONE: Draft = { month: '', year: '' };

function parse(date: string | null): Draft {
  const [year = '', month = ''] = date?.split('-') ?? [];
  return { month, year };
}

/** `null` mientras no sea una fecha completa: el back no guarda un documento con una a medio escribir. */
function format({ month, year }: Draft): string | null {
  if (year.length !== 4) return null;
  return month ? `${year}-${month}` : year;
}

function incomplete({ month, year }: Draft): string | undefined {
  if (year ? year.length === 4 : !month) return undefined;
  return year ? 'El año lleva cuatro números.' : 'Falta el año.';
}

/** Una fecha del CV (`YYYY` o `YYYY-MM`): mes opcional, en el idioma del CV, y año. */
export function DateField({
  label,
  name,
  value,
  onChange,
  disabled,
  problem,
}: {
  label: string;
  /** Para nombrar los dos controles: «de inicio» da «Mes de inicio» y «Año de inicio». */
  name: string;
  value: string | null;
  onChange: (date: string | null) => void;
  disabled?: boolean;
  problem?: string;
}) {
  const id = useId();
  const { language, ready } = useEditor();
  const [typed, setTyped] = useState(NONE);
  const [focused, setFocused] = useState(false);
  // Lo tipeado vale mientras sea lo que hay en el documento, que también puede cambiar por otro lado.
  const draft = format(typed) === value ? typed : parse(value);
  const message = (focused ? undefined : incomplete(draft)) ?? problem;
  const shared = {
    disabled: disabled || !ready,
    'aria-invalid': message ? true : undefined,
    'aria-describedby': message ? `${id}-problem` : undefined,
  };

  function change(next: Draft) {
    setTyped(next);
    onChange(format(next));
  }

  return (
    <fieldset
      onFocus={() => setFocused(true)}
      onBlur={({ currentTarget, relatedTarget }) => setFocused(currentTarget.contains(relatedTarget))}
      className="flex min-w-0 flex-1 basis-[160px] flex-col gap-50"
    >
      <legend className="mb-50 title-4 text-text-primary">{label}</legend>
      <div className="flex gap-50">
        <span className="relative block min-w-0 flex-1">
          <select
            {...shared}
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
      <p id={`${id}-problem`} aria-live="polite" className="body-6 text-text-error empty:-mt-50">
        {message}
      </p>
    </fieldset>
  );
}
