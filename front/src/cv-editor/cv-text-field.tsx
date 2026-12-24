'use client';

import { useId, type ClipboardEvent, type ComponentProps, type KeyboardEvent } from 'react';
import { control, FieldLabel } from '@/ui/field';
import { useEditor, useFieldProblem } from './editor-context';

type Field = HTMLInputElement | HTMLTextAreaElement;

interface CvTextFieldProps extends Pick<
  ComponentProps<'input'>,
  'autoComplete' | 'autoFocus' | 'inputMode' | 'placeholder'
> {
  /** Dónde está en el documento, con puntos: `contact.links.0.url`. */
  path: string;
  label: string;
  hideLabel?: boolean;
  /** Lo dice al lado de la etiqueta. Solo donde pueda parecer obligatorio. */
  optional?: boolean;
  value: string | undefined;
  onChange: (value: string, field: Field) => void;
  onPaste?: (event: ClipboardEvent<Field>) => void;
  onKeyDown?: (event: KeyboardEvent<Field>) => void;
  /** Qué decir si el back avisa que el formato no es válido. */
  warning?: string;
  /** Qué decir si el campo es obligatorio y está vacío. */
  missing?: string;
  /** `paragraph` es un solo párrafo: arranca en un renglón y crece con el texto. */
  multiline?: boolean | 'paragraph';
}

/** Sin `field-sizing` no crece solo: arranca más alto y se agranda a mano. */
const PARAGRAPH =
  'min-h-500 resize-none not-supports-[field-sizing:content]:min-h-900 not-supports-[field-sizing:content]:resize-y';

/** Todo texto del CV se edita acá, sin formato (ADR-0005, decisión 3). Es provisorio hasta que cierre S3 (#9). */
export function CvTextField({
  path,
  label,
  hideLabel,
  optional,
  value = '',
  onChange,
  warning,
  missing,
  multiline,
  ...props
}: CvTextFieldProps) {
  const id = useId();
  const { language, ready } = useEditor();
  const problem = useFieldProblem(path, { warning, missing });
  const shared = {
    id,
    'data-path': path,
    value,
    readOnly: !ready,
    lang: language,
    'aria-required': missing ? true : undefined,
    'aria-invalid': problem ? true : undefined,
    'aria-describedby': problem ? `${id}-problem` : undefined,
    ...props,
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-50">
      <FieldLabel htmlFor={id} hidden={hideLabel} optional={optional}>
        {label}
      </FieldLabel>
      {multiline ? (
        <textarea
          {...shared}
          rows={multiline === 'paragraph' ? 1 : undefined}
          onChange={(event) => onChange(event.target.value, event.target)}
          className={`${control} field-sizing-content ${multiline === 'paragraph' ? PARAGRAPH : 'min-h-[144px] resize-y'}`}
        />
      ) : (
        <input
          {...shared}
          type="text"
          onChange={(event) => onChange(event.target.value, event.target)}
          className={`${control} h-500`}
        />
      )}
      {/* Sin `role="alert"`, para no interrumpir a quien tipea, y siempre presente, para que se anuncie el cambio. */}
      <p id={`${id}-problem`} aria-live="polite" className="body-6 text-text-error empty:-mt-50">
        {problem}
      </p>
    </div>
  );
}
