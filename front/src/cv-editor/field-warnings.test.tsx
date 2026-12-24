import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ActionResult } from '@/api/result';
import type { SavedCvContent } from '@/api/client';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
import { baseCv, emptyContent } from './test-content';
import { mockEditorPage, openEditor } from './test-editor';

vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({}) }));

const email = () => screen.getByLabelText('Email');
const problem = (code: 'invalid' | 'too_long') => ({ field: 'content.contact.email', code, detail: '' });

describe('El aviso de un campo', () => {
  mockEditorPage();

  it('si el valor se guardó igual, no se ve como un error', () => {
    openEditor({ contact: { ...emptyContent.contact, email: 'ana@' } }, { warnings: [problem('invalid')] });

    expect(email()).toHaveAttribute('data-warning', 'true');
    expect(screen.getByText(/No parece un email completo/)).toHaveClass('text-text-warning');
  });

  it('si no se guardó, sí', async () => {
    const rejected: ActionResult<SavedCvContent> = {
      ok: false,
      error: {
        code: 'validation_failed',
        message: 'Hay datos para revisar.',
        fields: { 'content.contact.email': 'Es demasiado largo.' },
      },
    };
    render(
      <CvSessionsProvider save={async () => rejected}>
        <CvEditor cv={{ ...baseCv, id: 'rejected-cv', content: emptyContent, warnings: [] }} />
      </CvSessionsProvider>,
    );
    await userEvent.type(email(), 'a');

    await waitFor(() => expect(email()).toBeInvalid(), { timeout: 3000 });
    expect(email()).not.toHaveAttribute('data-warning');
    expect(screen.getByText('Es demasiado largo.')).toHaveClass('text-text-error');
  });
});
