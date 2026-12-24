import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/problem';
import { failure } from '@/api/result';
import NewJobPostingPage from './page';

vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({}) }));
vi.mock('@/job-posting/actions', () => ({ createJobPosting: vi.fn() }));
vi.mock('@/llm/load', () => ({
  loadLlmSettings: async () =>
    failure(new ApiError(500, { status: 500, code: 'internal_error', title: 'Falló', detail: 'Falló' })),
}));

afterEach(cleanup);

it('si no se pudo leer la configuración del LLM, la oferta se carga a mano igual', async () => {
  render(await NewJobPostingPage());

  expect(screen.getByLabelText('Texto de la oferta')).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Guardar oferta' })).toBeEnabled();
  expect(screen.getByRole('link', { name: 'Configurar LLM' })).toBeInTheDocument();
});
