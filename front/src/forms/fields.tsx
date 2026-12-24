import type { ComponentProps, ReactNode } from 'react';
import { Icon } from '@/shell/icons';
import { InlineError } from '@/ui/inline-error';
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
}

type ControlProps<Tag extends 'input' | 'textarea' | 'select'> = Omit<ComponentProps<Tag>, 'form' | 'name'>;

export function TextField({ form, name, label, optional, help, ...props }: FieldOptions & ControlProps<'input'>) {
  return (
    <Field {...{ form, name, label, optional, help }}>
      <input id={name} className={`${control} h-500`} {...props} {...controlProps(form, name, help)} />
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

function Field({ form, name, label, optional, help, children }: FieldOptions & { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-50">
      <label htmlFor={name} className="title-4 whitespace-nowrap text-text-primary">
        {label}
        {optional && <span className="body-6 text-text-tertiary"> (opcional)</span>}
      </label>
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

const helpId = (name: string) => `${name}-help`;

function controlProps(form: ActionForm, name: string, help: ReactNode) {
  const field = form.field(name);
  const describedBy = [help ? helpId(name) : undefined, field['aria-describedby']].filter(Boolean).join(' ');
  return { ...field, 'aria-describedby': describedBy || undefined };
}
