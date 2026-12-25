'use client';

import { useState, type FormEvent } from 'react';
import type { ChatGptStatus, LlmCheck, LlmSettings, SavedLlmSettings } from '@/api/client';
import type { FormAction } from '@/api/result';
import { SelectField } from '@/forms/fields';
import { useActionForm } from '@/forms/use-action-form';
import { useHydrated } from '@/forms/use-hydrated';
import { Button } from '@/ui/button';
import { CheckOutcome, notSaved, type Outcome } from './check-outcome';
import { planFix } from './provider';

const EXPIRED = 'llm_session_expired';

/** Con la cuenta conectada: elegir uno de los modelos del plan, probarlo y guardarlo. */
export function ChatGptModelForm({
  current,
  chatGpt,
  variant,
  checkAction,
  saveAction,
  onSaved,
  onExpired,
}: {
  /** El modelo en uso, si ya se usa el plan. */
  current: LlmSettings['model'] | null;
  chatGpt: ChatGptStatus;
  variant: 'primary' | 'secondary';
  checkAction: FormAction<LlmCheck>;
  saveAction: FormAction<SavedLlmSettings>;
  onSaved: () => void;
  /** Hay que volver a entrar: lo dice la pantalla, porque el formulario se puede ir. */
  onExpired: () => void;
}) {
  const hydrated = useHydrated();
  // Si no se pudo traer la lista, por lo menos está el que se usa.
  const models = chatGpt.models.length === 0 && current ? [current] : chatGpt.models;
  const [chosen, setChosen] = useState(current?.id ?? chatGpt.lastModel ?? '');
  const [seen, setSeen] = useState(current?.id);
  // Se guardó acá o en otra pestaña: el que vale es ese.
  if (seen !== current?.id) {
    setSeen(current?.id);
    if (current) setChosen(current.id);
  }
  const model = models.some(({ id }) => id === chosen) ? chosen : '';
  const [outcome, setOutcome] = useState<Outcome | undefined>(
    chatGpt.problem && !current ? { problem: chatGpt.problem, works: '' } : undefined,
  );
  const [submitted, setSubmitted] = useState<'check' | 'save'>('check');

  const check = useActionForm(checkAction, {
    onSuccess: ({ problem }) => {
      if (problem?.code === EXPIRED) return onExpired();
      setOutcome({
        problem,
        works: model ? 'La conexión funciona.' : 'La conexión funciona. Elegí un modelo y guardá.',
      });
    },
  });
  const save = useActionForm(saveAction, {
    onSuccess: ({ settings }) => {
      onSaved();
      const problem = settings?.lastCheck.problem ?? null;
      setOutcome({
        problem,
        works: 'Modelo guardado. La conexión funciona.',
        // Si el plan no se puede usar, ya se sabía: la prueba no lo ve.
        failed: planFix(problem?.code) ? 'Modelo guardado.' : 'Modelo guardado, pero la prueba falló.',
      });
    },
    onFailure: ({ code }) => {
      if (code === EXPIRED) onExpired();
    },
  });
  const form = submitted === 'save' ? save : check;
  const error = submitted === 'save' ? notSaved(save.error) : check.error;
  const pending = check.pending || save.pending;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (pending) return event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const saving = submitter?.getAttribute('value') === 'save';
    setSubmitted(saving ? 'save' : 'check');
    setOutcome(undefined);
    (saving ? save : check).onSubmit(event);
  }

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      onChange={() => setOutcome(undefined)}
      noValidate
      aria-labelledby="chatgpt"
      className="flex flex-col gap-200"
    >
      <input type="hidden" name="provider" value="openai" />
      <div className="grid gap-200 @min-[640px]:grid-cols-2">
        <SelectField
          form={form}
          name="model"
          id="chatgpt-model"
          label="Modelo de ChatGPT"
          value={model}
          onChange={(event) => setChosen(event.target.value)}
          disabled={models.length === 0}
          help={
            chatGpt.models.length === 0
              ? 'Probá la conexión para ver los modelos de tu plan.'
              : 'Los modelos que incluye tu plan.'
          }
        >
          {!model && <option value="">{models.length === 0 ? 'Sin modelos todavía' : 'Elegí un modelo'}</option>}
          {models.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
        <div className="flex flex-wrap gap-100">
          <Button type="submit" value="check" variant="secondary" disabled={!hydrated} busy={pending}>
            {check.pending ? 'Probando conexión' : 'Probar conexión'}
          </Button>
          <Button type="submit" value="save" variant={variant} disabled={!hydrated || !model} busy={pending}>
            {save.pending ? 'Guardando modelo' : 'Guardar modelo'}
          </Button>
        </div>
        <CheckOutcome outcome={outcome} error={form.error?.code === EXPIRED ? undefined : error} />
      </div>
    </form>
  );
}
