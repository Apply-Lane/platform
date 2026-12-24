import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveLlmSettings } from './actions';

const { refresh, PUT } = vi.hoisted(() => ({ refresh: vi.fn(), PUT: vi.fn() }));
vi.mock('next/cache', () => ({ refresh }));
vi.mock('@/api/server', async (original) => ({ ...(await original<object>()), serverApi: () => ({ PUT }) }));

const problem = (code: string) => ({
  error: { status: 409, code, title: '', detail: '' },
  response: new Response(null, { status: 409 }),
});

afterEach(() => vi.clearAllMocks());

describe('Guardar la configuración del LLM', () => {
  it('si cambió en otra pestaña, vuelve a cargar la pantalla para mostrar la actual', async () => {
    PUT.mockResolvedValue(problem('llm_settings_changed'));

    const result = await saveLlmSettings(new FormData());

    expect(result.ok ? undefined : result.error.message).toMatch(/cambió mientras probábamos/);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('con otro error no la recarga', async () => {
    PUT.mockResolvedValue(problem('conflict'));

    expect((await saveLlmSettings(new FormData())).ok).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });
});
