'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import type { LlmCheck, LlmProvider, LlmSettings, LlmStatus } from '@/api/client';
import { describeError, type Problem } from '@/api/problem';
import type { FormAction } from '@/api/result';
import { SelectField, TextField } from '@/forms/fields';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { PROVIDER_NAMES } from './provider';

const PROVIDER: LlmProvider = 'anthropic';

interface Outcome {
  works: string;
  problem: Problem | null;
  /** Va antes del motivo si la prueba falló. */
  failed?: string;
}

export function LlmSettingsForm({
  settings,
  checkAction,
  saveAction,
  justDeleted = false,
  onSaved,
}: {
  settings: LlmSettings | null;
  checkAction: FormAction<LlmCheck>;
  saveAction: FormAction<LlmStatus>;
  justDeleted?: boolean;
  onSaved?: () => void;
}) {
  const hydrated = useHydrated();
  const [models, setModels] = useState(settings ? [settings.model] : []);
  const [model, setModel] = useState(settings?.model.id ?? '');
  const [outcome, setOutcome] = useState<Outcome>();
  const [submitted, setSubmitted] = useState<'check' | 'save'>('check');
  const [keyField, setKeyField] = useState(0);
  const clearKeyField = () => setKeyField((count) => count + 1);
  const [configured, setConfigured] = useState(settings !== null);

  if (configured !== (settings !== null)) {
    setConfigured(settings !== null);
    if (!settings) {
      setModels([]);
      setModel('');
      setOutcome(undefined);
      clearKeyField();
    }
  }

  const title = useRef<HTMLHeadingElement>(null);
  const [announced, setAnnounced] = useState(false);
  if (justDeleted !== announced) {
    setAnnounced(justDeleted);
    if (justDeleted) setOutcome({ problem: null, works: 'Configuración borrada.' });
  }
  // El botón que tenía el foco se fue con la configuración.
  useEffect(() => {
    if (justDeleted) title.current?.focus();
  }, [justDeleted]);

  const check = useActionForm(checkAction, {
    onSuccess: ({ problem, models: offered }) => {
      if (offered.length > 0) {
        setModels(offered);
        if (!offered.some(({ id }) => id === model)) setModel('');
      }
      setOutcome({
        problem,
        works: model ? 'La conexión funciona.' : 'La conexión funciona. Elegí un modelo y guardá.',
      });
    },
  });
  const save = useActionForm(saveAction, {
    onSuccess: ({ settings: saved }) => {
      clearKeyField();
      onSaved?.();
      setOutcome({
        problem: saved?.lastCheck.problem ?? null,
        works: 'Configuración guardada. La conexión funciona.',
        failed: 'Configuración guardada, pero la prueba falló.',
      });
    },
  });
  const form = submitted === 'save' ? save : check;
  const blocked = !hydrated || check.pending || save.pending;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const { submitter } = event.nativeEvent as SubmitEvent;
    const saving = submitter?.getAttribute('value') === 'save';
    setSubmitted(saving ? 'save' : 'check');
    setOutcome(undefined);
    (saving ? save : check).onSubmit(event);
  }

  return (
    <form
      // Con `get`, un envío antes de hidratar dejaría la key en la URL.
      method="post"
      onSubmit={onSubmit}
      onChange={() => setOutcome(undefined)}
      noValidate
      aria-labelledby="llm-connection"
      className="flex flex-col gap-200 card"
    >
      <div className="flex flex-col gap-25">
        <h2 ref={title} tabIndex={-1} id="llm-connection" className="title-2 rounded-r4 text-text-primary focus-ring">
          {settings ? 'Cambiar la conexión' : `Conectar ${PROVIDER_NAMES[PROVIDER]}`}
        </h2>
        {!settings && (
          <p className="body-6 max-w-[640px] text-pretty text-text-tertiary">
            Necesitás una API key de la consola de Claude, que se paga por uso y va aparte de un plan Pro o Max.
          </p>
        )}
      </div>
      <input type="hidden" name="provider" value={PROVIDER} />
      <div className="grid gap-200 @min-[640px]:grid-cols-2">
        <TextField
          key={keyField}
          form={form}
          name="apiKey"
          label="API key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          help={
            settings
              ? `La guardada termina en ${settings.apiKeyHint}. Escribí otra solo si querés reemplazarla.`
              : 'Empieza con sk-ant-.'
          }
        />
        <SelectField
          form={form}
          name="model"
          label="Modelo"
          value={model}
          onChange={(event) => setModel(event.target.value)}
          disabled={models.length === 0}
          help={
            models.length === 0 || (settings && models.length === 1)
              ? 'Probá la conexión para ver los modelos de tu cuenta.'
              : 'Los modelos de tu cuenta que sirven para Apply Lane.'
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
          <Button type="submit" value="check" variant="secondary" disabled={blocked}>
            {check.pending ? 'Probando conexión' : 'Probar conexión'}
          </Button>
          <Button type="submit" value="save" disabled={blocked || models.length === 0}>
            {save.pending ? 'Guardando' : 'Guardar'}
          </Button>
        </div>
        <div className="min-w-0">
          <p role="status" className="body-6 text-text-secondary">
            {outcome && !outcome.problem && outcome.works}
          </p>
          <InlineError>
            {outcome?.problem
              ? [outcome.failed, describeError(outcome.problem).message].filter(Boolean).join(' ')
              : !outcome && form.error?.message}
          </InlineError>
        </div>
      </div>
    </form>
  );
}

const never = () => () => {};

function useHydrated(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
