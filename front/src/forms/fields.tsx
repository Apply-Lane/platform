import type { ComponentProps, ReactNode } from 'react';
import { Icon } from '@/shell/icons';
import { InlineError } from '@/ui/inline-error';
import { Skeleton } from '@/ui/skeleton';
import type { ActionForm } from './use-action-form';

const control =
  'w-full min-w-0 rounded-r12 border border-border-primary bg-surface-secondary px-100 py-75 body-6 text-text-primary ' +
  'placeholder:text-text-tertiary focus-ring transition-[background-color,border-color] duration-[var(--dur-color)] ' +
  'ease-brand hover:bg-surface-secondary-hover aria-invalid:border-text-error disabled:cursor-not-allowed disabled:text-text-disabled';

interface FieldOptions {
  form: ActionForm;
  name: string;
  label: string;
  optional?: boolean;
  help?: ReactNode;
  /** Una palabra al lado del nombre del campo, como «completado». */
  mark?: string;
}

type ControlProps<Tag extends 'input' | 'textarea' | 'select'> = Omit<ComponentProps<Tag>, 'form' | 'name'>;

/** Con `filling` muestra un skeleton en lugar del valor, y se puede escribir igual. */
export function TextField({
  form,
  name,
  label,
  optional,
  help,
  mark,
  filling = false,
  ...props
}: FieldOptions & { filling?: boolean } & ControlProps<'input'>) {
  return (
    <Field {...{ form, name, label, optional, help, mark }}>
      <span className="relative block">
        <input
          id={name}
          className={`peer ${control} h-500 ${filling ? 'not-focus:text-transparent' : ''}`}
          {...props}
          {...controlProps(form, name, help, mark)}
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
  label,
  optional,
  help,
  ...props
}: FieldOptions & ControlProps<'textarea'>) {
  return (
    <Field {...{ form, name, label, optional, help }}>
      <textarea id={name} className={`${control} resize-y`} {...props} {...controlProps(form, name, help)} />
    </Field>
  );
}

export function SelectField({ form, name, label, optional, help, ...props }: FieldOptions & ControlProps<'select'>) {
  return (
    <Field {...{ form, name, label, optional, help }}>
      <span className="relative block">
        <select
          id={name}
          className={`${control} h-500 cursor-pointer appearance-none pr-500`}
          {...props}
          {...controlProps(form, name, help)}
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

function Field({ form, name, label, optional, help, mark, children }: FieldOptions & { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-50">
      <div className="flex items-center justify-between gap-75">
        <label htmlFor={name} className="title-4 whitespace-nowrap text-text-primary">
          {label}
          {optional && <span className="body-6 text-text-tertiary"> (opcional)</span>}
        </label>
        {mark && (
          <span
            id={markId(name)}
            className="rounded-full bg-surface-accent-subtle px-75 py-25 caption-4 text-text-primary"
          >
            {mark}
          </span>
        )}
      </div>
      {children}
      {help && (
        <p id={helpId(name)} className="caption-5 text-text-tertiary">
          {help}
        </p>
      )}
      <InlineError {...form.fieldError(name)} />
    </div>
  );
}

const markId = (name: string) => `${name}-mark`;
const helpId = (name: string) => `${name}-help`;

function controlProps(form: ActionForm, name: string, help: ReactNode, mark?: string) {
  const field = form.field(name);
  const describedBy = [mark ? markId(name) : undefined, help ? helpId(name) : undefined, field['aria-describedby']]
    .filter(Boolean)
    .join(' ');
  return { ...field, 'aria-describedby': describedBy || undefined };
}
