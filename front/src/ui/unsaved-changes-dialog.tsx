import { ConfirmDialog } from './confirm-dialog';

export function UnsavedChangesDialog({
  text,
  onLeave,
  onStay,
}: {
  text: string;
  onLeave: () => void;
  onStay: () => void;
}) {
  return (
    <ConfirmDialog
      title="Hay cambios sin guardar"
      text={text}
      action="Salir sin guardar"
      cancel="Seguir editando"
      onConfirm={onLeave}
      onCancel={onStay}
    />
  );
}
