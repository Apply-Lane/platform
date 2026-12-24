'use client';

import { useRef, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import type { JobPosting, LlmProvider } from '@/api/client';
import type { FormAction } from '@/api/result';
import { TextAreaField } from '@/forms/fields';
import { UnsavedChangesGuard } from '@/forms/unsaved-changes-guard';
import { useActionForm } from '@/forms/use-action-form';
import { useHydrated } from '@/forms/use-hydrated';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { ExtractionStatus } from './extraction-status';
import { JobPostingFields, LEAVE_TEXT } from './job-posting-fields';
import { PASTE_SETTLE_MS, useExtraction } from './use-extraction';

const PASTED = ['insertFromPaste', 'insertFromDrop'];

/** `provider` es el del LLM configurado, o `null` si no hay: la carga a mano funciona igual. */
export function CreateJobPostingForm({
  action,
  provider,
}: {
  action: FormAction<JobPosting>;
  provider: LlmProvider | null;
}) {
  const element = useRef<HTMLFormElement>(null);
  const form = useActionForm(action, {
    unanswered:
      'No tuvimos respuesta de Apply Lane. Puede que la oferta se haya guardado igual: fijate en Ofertas antes de volver a intentar.',
  });
  const hydrated = useHydrated();
  const { extraction, start, edited, textEdited, cancel } = useExtraction();

  /** El texto que había antes de pegar, si lo pegado lo reemplaza entero. */
  const replacedText = useRef<string>(undefined);

  function onPaste({ target }: ClipboardEvent) {
    const { name, value, selectionStart, selectionEnd } = target as HTMLTextAreaElement;
    if (name !== 'text') return;
    const rest = value.slice(0, selectionStart) + value.slice(selectionEnd);
    replacedText.current = rest.trim() === '' ? value : undefined;
  }

  function onDrop({ target }: DragEvent) {
    const { name, value } = target as HTMLTextAreaElement;
    if (name === 'text') replacedText.current = value.trim() === '' ? value : undefined;
  }

  function onChange({ target, nativeEvent }: FormEvent<HTMLFormElement>) {
    const { name, value } = target as unknown as HTMLInputElement;
    if (name !== 'text') return edited(name);
    const pasted = PASTED.includes((nativeEvent as InputEvent).inputType);
    if (provider && pasted && value.trim() !== '') {
      void start(element.current!, { replacedText: replacedText.current, delayMs: PASTE_SETTLE_MS });
    } else {
      textEdited(element.current!);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    cancel(element.current!);
    form.onSubmit(event);
  }

  const unsaved = () => [...new FormData(element.current!).values()].some((value) => value !== '');

  function complete() {
    const text = element.current!.elements.namedItem('text') as HTMLTextAreaElement;
    if (text.value.trim() === '') text.focus();
    else void start(element.current!, { refill: true });
  }

  return (
    <>
      <form
        ref={element}
        onSubmit={onSubmit}
        onChange={onChange}
        onPaste={onPaste}
        onDrop={onDrop}
        noValidate
        className="flex flex-col gap-200 card"
      >
        <JobPostingFields form={form} extraction={extraction} />
        <ExtractionStatus
          provider={provider}
          extraction={extraction}
          disabled={!hydrated || form.pending}
          onStart={complete}
        />
        <TextAreaField
          form={form}
          name="text"
          label="Texto de la oferta"
          help="Hasta 50.000 caracteres. Se guarda tal como lo pegues."
          rows={15}
        />
        <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
          <Button type="submit" busy={form.pending}>
            {form.pending ? 'Guardando oferta' : 'Guardar oferta'}
          </Button>
          <InlineError>{form.error?.message}</InlineError>
        </div>
      </form>
      <UnsavedChangesGuard unsaved={unsaved} saving={form.pending} text={LEAVE_TEXT} />
    </>
  );
}
