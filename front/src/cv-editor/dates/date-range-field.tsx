'use client';

import type { CvContent } from '@/api/client';
import { useEditor, useFieldProblem } from '../editor-context';
import { DateField } from './date-field';

type DateRange = CvContent['experience'][number]['dates'];

/** Inicio, fin y «sigue en curso», que vacía y deshabilita el fin. `path` es `experience.0.dates`. */
export function DateRangeField({
  path,
  value,
  onChange,
  currentLabel,
  missingStart,
}: {
  path: string;
  value: DateRange;
  onChange: (update: (dates: DateRange) => DateRange) => void;
  currentLabel: string;
  /** Qué decir si el inicio es obligatorio y falta. */
  missingStart?: string;
}) {
  const { ready } = useEditor();
  // Los avisos dependen de las dos fechas: con que cambie una, ya no se sabe si valen.
  const startProblem = useFieldProblem(`${path}.start`, { missing: missingStart, comparing: path });
  const endProblem = useFieldProblem(`${path}.end`, {
    warning: 'Es anterior a la fecha de inicio.',
    comparing: path,
  });

  return (
    <div className="flex flex-col gap-75">
      <div className="flex flex-wrap items-start gap-x-200 gap-y-100">
        <DateField
          label="Inicio"
          name="de inicio"
          value={value.start}
          onChange={(start) => onChange((current) => ({ ...current, start }))}
          problem={startProblem}
        />
        <DateField
          // Al marcar «actual» se descarta también lo que estuviera a medio escribir.
          key={String(value.current)}
          label="Fin"
          name="de fin"
          value={value.end}
          onChange={(end) => onChange((current) => ({ ...current, end }))}
          disabled={value.current}
          problem={endProblem}
        />
      </div>
      <label className="flex w-fit cursor-pointer items-center gap-75 py-50 body-6 text-text-primary">
        <input
          type="checkbox"
          checked={value.current}
          disabled={!ready}
          onChange={({ target }) =>
            onChange((current) => ({
              ...current,
              end: target.checked ? null : current.end,
              current: target.checked,
            }))
          }
          className="size-200 cursor-pointer accent-action-primary focus-ring"
        />
        {currentLabel}
      </label>
    </div>
  );
}
