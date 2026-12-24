import type { ReactNode } from 'react';

export function LocalAccountName({ llmStatus, className }: { llmStatus: ReactNode; className: string }) {
  return (
    <span className={className}>
      <span className="title-4 text-text-primary">Cuenta local</span>
      {llmStatus}
    </span>
  );
}
