'use client';

import type { CvContent } from '@/api/client';
import { useEditor, useFieldProblem } from '../editor-context';
import { DateField, OUT_OF_RANGE } from './date-field';

type DateRange = CvContent['experience'][number]['dates'];

const NONE: DateRange = { start: null, end: null, current: false };

/** Inicio, fin y «sigue en curso», que vacía y deshabilita el fin. `path` es `experience.0.dates`. */
export function DateRangeField({
  path,
  value = NONE,
  onChange,
  currentLabel,
  missingStart,
}: {
  path: string;
  /** Opcional, como en un proyecto. */
  value?: DateRange;
  onChange: (update: (dates: DateRange | undefined) => DateRange) => void;
  currentLabel: string;
  /** Qué decir si el inicio es obligatorio y falta. */
  missingStart?: string;
}) {
  const { ready } = useEditor();
  // Los avisos dependen de las dos fechas: con que cambie una, ya no se sabe si valen.
  const startProblem = useFieldProblem(`${path}.start`, {
    warning: OUT_OF_RANGE,
    missing: missingStart,
    comparing: path,
  });
  const endProblem = useFieldProblem(`${path}.end`, { warning: OUT_OF_RANGE, comparing: path });
  const orderProblem = useFieldProblem(path, { warning: 'Es anterior a la fecha de inicio.' });
  const change = (next: Partial<DateRange>) => onChange((current = NONE) => ({ ...current, ...next }));

  return (
    <div className="flex flex-col gap-75">
      <div className="flex flex-wrap items-start gap-x-200 gap-y-100">
        <DateField
          path={`${path}.start`}
          label="Inicio"
          name="de inicio"
          value={value.start}
          onChange={(start) => change({ start: start ?? null })}
          problem={startProblem}
        />
        <DateField
          // Al marcar «actual» se descarta también lo que estuviera a medio escribir.
          key={String(value.current)}
          path={`${path}.end`}
          label="Fin"
          name="de fin"
          value={value.end}
          onChange={(end) => change({ end: end ?? null })}
          disabled={value.current}
          problem={endProblem ?? orderProblem}
        />
      </div>
      <label className="-mx-75 flex min-h-[44px] w-fit cursor-pointer items-center gap-75 rounded-r12 px-75 body-6 text-text-primary transition-[background-color,scale] duration-[var(--dur-color)] ease-brand not-has-disabled:hover:bg-surface-secondary-hover not-has-disabled:active:scale-[.98] has-disabled:cursor-not-allowed has-disabled:text-text-disabled">
        <input
          type="checkbox"
          data-path={`${path}.current`}
          checked={value.current}
          disabled={!ready}
          onChange={({ target }) => change(target.checked ? { end: null, current: true } : { current: false })}
          className="size-200 cursor-[inherit] accent-action-primary focus-ring"
        />
        {currentLabel}
      </label>
    </div>
  );
}
