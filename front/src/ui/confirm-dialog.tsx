import { FormDialog, type FormDialogProps } from './form-dialog';

/** Pregunta antes de algo que no se puede deshacer. El foco empieza en cancelar. */
export function ConfirmDialog({
  onConfirm,
  ...props
}: Omit<FormDialogProps, 'onSubmit' | 'danger' | 'children'> & {
  text: string;
  /** Es el envío de un formulario: acepta el `onSubmit` de `useDialogForm`. */
  onConfirm: FormDialogProps['onSubmit'];
}) {
  return <FormDialog {...props} danger onSubmit={onConfirm} />;
}
