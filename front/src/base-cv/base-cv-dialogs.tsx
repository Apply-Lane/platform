'use client';

import type { BaseCvSummary } from '@/api/client';
import type { FormAction } from '@/api/result';
import { SelectField, TextField } from '@/forms/fields';
import { LanguageOptions } from '@/forms/language';
import { DIALOG_TIMEOUT_MS, useActionForm, type ActionFormOptions } from '@/forms/use-action-form';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import { FormDialog } from '@/ui/form-dialog';

interface DialogProps<T> {
  baseCv: BaseCvSummary;
  action: FormAction<T>;
  onDone: (data: T) => void;
  onCancel: () => void;
}

interface FormDialogProps extends DialogProps<BaseCvSummary> {
  /** Guarda lo que falte del CV, si lo que se pide parte de eso. */
  before: ActionFormOptions<BaseCvSummary>['before'];
}

interface FormTexts {
  title: string;
  name: string;
  submit: string;
  pending: string;
}

/** El máximo del back (`back/src/cv/base-cv.dto.ts`). */
const MAX_NAME = 200;
const DUPLICATED = ' (duplicado)';

export function EditBaseCvDialog(props: FormDialogProps) {
  const { name } = props.baseCv;
  const texts = { title: 'Cambiar nombre o idioma', name, submit: 'Guardar cambios', pending: 'Guardando cambios' };
  return <BaseCvFormDialog {...props} {...texts} />;
}

export function DuplicateBaseCvDialog(props: FormDialogProps) {
  const { name } = props.baseCv;
  return (
    <BaseCvFormDialog
      {...props}
      title={`Duplicar «${name}»`}
      name={name.slice(0, MAX_NAME - DUPLICATED.length) + DUPLICATED}
      submit="Duplicar CV base"
      pending="Duplicando CV base"
    />
  );
}

function BaseCvFormDialog({
  baseCv,
  before,
  action,
  onDone,
  onCancel,
  title,
  name,
  submit,
  pending,
}: FormDialogProps & FormTexts) {
  const form = useActionForm(action, { before, onSuccess: onDone, timeoutMs: DIALOG_TIMEOUT_MS });

  return (
    <FormDialog
      title={title}
      action={submit}
      onSubmit={form.onSubmit}
      onCancel={onCancel}
      pending={form.pending && (form.waiting ? 'Guardando el CV' : pending)}
      cancellable={form.waiting}
      error={form.error?.message}
    >
      <div className="flex flex-col gap-200">
        <TextField form={form} name="name" label="Nombre" defaultValue={name} autoComplete="off" />
        <SelectField
          form={form}
          name="language"
          label="Idioma del CV"
          defaultValue={baseCv.language}
          help="Cambia los títulos de sección y las fechas. Lo que escribiste no se traduce."
        >
          <LanguageOptions />
        </SelectField>
      </div>
    </FormDialog>
  );
}

export function DeleteBaseCvDialog({ baseCv, action, onDone, onCancel }: DialogProps<unknown>) {
  const form = useActionForm(action, { onSuccess: onDone, timeoutMs: DIALOG_TIMEOUT_MS });

  return (
    <ConfirmDialog
      title={`¿Borrar «${baseCv.name}»?`}
      text="Se borran el CV y los PDF que Apply Lane guardó al exportarlo. No se puede deshacer."
      action="Borrar CV base"
      onConfirm={form.onSubmit}
      onCancel={onCancel}
      pending={form.pending && 'Borrando CV base'}
      error={form.error?.message}
    />
  );
}
