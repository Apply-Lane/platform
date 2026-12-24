import type { ComponentProps, ReactNode } from 'react';
import { Icon } from '@/shell/icons';
import { control, FieldLabel } from '@/ui/field';
import { InlineError } from '@/ui/inline-error';
import { Skeleton } from '@/ui/skeleton';
import type { ActionForm } from './use-action-form';

interface FieldOptions {
  form: ActionForm;
  name: string;
  /** Si no es el `name`: cuando otro formulario de la pantalla tiene un campo que se llama igual. */
  id?: string;
  label: string;
  optional?: boolean;
  help?: ReactNode;
  /** Una palabra al lado del nombre del campo, como «completado». */
  mark?: string;
}

type ControlProps<Tag extends 'input' | 'textarea' | 'select'> = Omit<ComponentProps<Tag>, 'form' | 'name' | 'id'>;

/** Con `filling` muestra un skeleton en lugar del valor, y se puede escribir igual. */
export function TextField({
  form,
  name,
  id = name,
  label,
  optional,
  help,
  mark,
  filling = false,
  ...props
}: FieldOptions & { filling?: boolean } & ControlProps<'input'>) {
  return (
    <Field {...{ form, name, id, label, optional, help, mark }}>
      <span className="relative block">
        <input
          id={id}
          className={`peer ${control} h-500 ${filling ? 'not-focus:text-transparent' : ''}`}
          {...props}
          {...controlProps(form, name, id, help, mark)}
        />
        {filling && (
          <Skeleton className="pointer-events-none absolute top-1/2 left-100 h-[12px] w-[56%] -translate-y-1/2 rounded-r4 peer-focus:hidden" />
        )}
      </span>
    </Field>
  );
}

export function TextAreaField({
  form,
  name,
  id = name,
  label,
  optional,
  help,
  ...props
}: FieldOptions & ControlProps<'textarea'>) {
  return (
    <Field {...{ form, name, id, label, optional, help }}>
      <textarea id={id} className={`${control} resize-y`} {...props} {...controlProps(form, name, id, help)} />
    </Field>
  );
}

export function SelectField({
  form,
  name,
  id = name,
  label,
  optional,
  help,
  ...props
}: FieldOptions & ControlProps<'select'>) {
  return (
    <Field {...{ form, name, id, label, optional, help }}>
      <span className="relative block">
        <select
          id={id}
          className={`${control} h-500 cursor-pointer appearance-none pr-500`}
          {...props}
          {...controlProps(form, name, id, help)}
        />
        <Icon
          name="caret"
          size={16}
          className="pointer-events-none absolute top-1/2 right-100 -translate-y-1/2 text-icon-default"
        />
      </span>
    </Field>
  );
}

function Field({
  form,
  name,
  id = name,
  label,
  optional,
  help,
  mark,
  children,
}: FieldOptions & { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-50">
      <div className="flex items-center justify-between gap-75">
        <FieldLabel htmlFor={id} optional={optional}>
          {label}
        </FieldLabel>
        {mark && (
          <span
            id={markId(id)}
            className="rounded-full bg-surface-accent-subtle px-75 py-25 caption-4 text-text-primary"
          >
            {mark}
          </span>
        )}
      </div>
      {children}
      {help && (
        <p id={helpId(id)} className="caption-5 text-text-tertiary">
          {help}
        </p>
      )}
      <InlineError {...form.fieldError(name)} />
    </div>
  );
}

const markId = (id: string) => `${id}-mark`;
const helpId = (id: string) => `${id}-help`;

function controlProps(form: ActionForm, name: string, id: string, help: ReactNode, mark?: string) {
  const field = form.field(name);
  const describedBy = [mark ? markId(id) : undefined, help ? helpId(id) : undefined, field['aria-describedby']]
    .filter(Boolean)
    .join(' ');
  return { ...field, 'aria-describedby': describedBy || undefined };
}
