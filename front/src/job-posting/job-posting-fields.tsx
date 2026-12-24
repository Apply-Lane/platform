import type { JobPosting } from '@/api/client';
import { SelectField, TextField } from '@/forms/fields';
import { LanguageOptions } from '@/forms/language';
import type { ActionForm } from '@/forms/use-action-form';
import type { ExtractedField, Extraction } from './use-extraction';

export const LEAVE_TEXT = 'Si salís ahora, se pierde lo que escribiste en esta oferta.';

/** Sin `jobPosting` es una oferta nueva, y el idioma se puede dejar para que lo detecte el back. */
export function JobPostingFields({
  form,
  jobPosting,
  extraction,
}: {
  form: ActionForm;
  jobPosting?: JobPosting;
  extraction?: Extraction;
}) {
  const estimatedFrom = extraction?.estimatedFrom && extraction.completed.includes('publishedOn');
  const extracted = (name: ExtractedField) => ({
    form,
    name,
    filling: extraction?.filling.includes(name),
    mark: extraction?.completed.includes(name) ? 'completado' : undefined,
  });

  return (
    <div className="grid items-start gap-200 @min-[560px]:grid-cols-2 @min-[860px]:grid-cols-3">
      <TextField {...extracted('company')} label="Empresa" defaultValue={jobPosting?.company} autoComplete="off" />
      <TextField {...extracted('role')} label="Puesto" defaultValue={jobPosting?.role} autoComplete="off" />
      <TextField
        {...extracted('location')}
        label="Lugar"
        optional
        defaultValue={jobPosting?.location ?? undefined}
        autoComplete="off"
      />
      <TextField
        {...extracted('publishedOn')}
        {...(estimatedFrom && { mark: 'revisar', help: `La oferta dice «${extraction.estimatedFrom}».` })}
        label="Publicada el"
        optional
        type="date"
        defaultValue={jobPosting?.publishedOn ?? undefined}
      />
      <SelectField form={form} name="language" label="Idioma" defaultValue={jobPosting?.language}>
        {!jobPosting && <option value="">Detectar del texto</option>}
        <LanguageOptions />
      </SelectField>
    </div>
  );
}
