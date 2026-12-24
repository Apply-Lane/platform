import type { JobPosting } from '@/api/client';
import { SelectField, TextField } from '@/forms/fields';
import type { ActionForm } from '@/forms/use-action-form';

/** Sin `jobPosting` es una oferta nueva, y el idioma se puede dejar para que lo detecte el back. */
export function JobPostingFields({ form, jobPosting }: { form: ActionForm; jobPosting?: JobPosting }) {
  return (
    <div className="grid items-start gap-200 @min-[480px]:grid-cols-2 @min-[860px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px_200px]">
      <TextField form={form} name="company" label="Empresa" defaultValue={jobPosting?.company} autoComplete="off" />
      <TextField form={form} name="role" label="Puesto" defaultValue={jobPosting?.role} autoComplete="off" />
      <TextField
        form={form}
        name="publishedOn"
        label="Publicada el"
        optional
        type="date"
        defaultValue={jobPosting?.publishedOn ?? undefined}
      />
      <SelectField form={form} name="language" label="Idioma" defaultValue={jobPosting?.language}>
        {!jobPosting && <option value="">Detectar del texto</option>}
        <option value="es">Español</option>
        <option value="en">Inglés</option>
      </SelectField>
    </div>
  );
}
