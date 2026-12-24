'use client';

import type { BaseCv } from '@/api/client';
import type { FormAction } from '@/api/result';
import { SelectField, TextField } from '@/forms/fields';
import { LanguageOptions } from '@/forms/language';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';

export function CreateBaseCvForm({ action }: { action: FormAction<BaseCv> }) {
  const form = useActionForm(action, {
    unanswered:
      'No tuvimos respuesta de Apply Lane. Puede que el CV base se haya creado igual: fijate en CVs base antes de volver a intentar.',
  });

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex max-w-[720px] flex-col gap-200 card">
      <div className="grid items-start gap-200 @min-[480px]:grid-cols-[minmax(0,1fr)_200px]">
        <TextField
          form={form}
          name="name"
          label="Nombre"
          help="Para reconocerlo en tu lista. No sale en el CV."
          autoComplete="off"
        />
        <SelectField form={form} name="language" label="Idioma del CV">
          <LanguageOptions />
        </SelectField>
      </div>
      <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
        <Button type="submit" aria-disabled={form.pending}>
          {form.pending ? 'Creando CV base' : 'Crear CV base'}
        </Button>
        <InlineError>{form.error?.message}</InlineError>
      </div>
    </form>
  );
}
