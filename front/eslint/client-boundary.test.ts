// @vitest-environment node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const front = fileURLToPath(new URL('..', import.meta.url));
const eslint = new ESLint({ cwd: front });

/** Los problemas de la regla en un archivo de ejemplo, lintado con la configuración real del front. */
async function problems(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: path.join(front, file) });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'apply-lane/client-boundary')
    .map((message) => message.message);
}

const client = (body: string) => `'use client';\n\n${body}\n`;

describe('apply-lane/client-boundary: el código de cliente no habla con el back', () => {
  it.each([
    ['el cliente de la API, con alias', "import { createApiClient } from '@/api/client';"],
    ['el cliente de la API, con ruta relativa', "import { loadLocalAccount } from '../api/client';"],
    ['el cliente del servidor', "import { serverApi } from '@/api/server';"],
    ['la configuración con la dirección del back', "import { serverConfig } from '@/config';"],
    ['openapi-fetch', "import createClient from 'openapi-fetch';"],
    ['un import dinámico', "const load = () => import('@/api/server');"],
    ['una reexportación', "export { serverApi } from '@/api/server';"],
  ])('marca %s', async (_, line) => {
    expect(await problems('src/forms/example.tsx', client(line))).toHaveLength(1);
  });

  it.each([
    ['process.env', 'export const url = process.env.API_URL;'],
    ["process['env']", "export const url = process['env'].API_URL;"],
    ['globalThis.process.env', 'export const url = globalThis.process.env.API_URL;'],
    ['desarmando process', 'const { env } = process;\nexport const url = env.API_URL;'],
  ])('marca leer una variable de entorno, como la dirección del back, con %s', async (_, code) => {
    expect(await problems('src/forms/example.tsx', client(code))).toHaveLength(1);
  });

  it.each(['src/forms/example.js', 'src/forms/example.jsx'])('aplica también a %s', async (file) => {
    expect(await problems(file, client("import { serverApi } from '@/api/server';"))).toHaveLength(1);
  });

  it('deja importar tipos, errores, resultados y acciones', async () => {
    const code = client(
      [
        "import type { Account } from '@/api/client';",
        "import { type ApiClient } from '@/api/client';",
        "import { describeError } from '@/api/problem';",
        "import { failure } from '@/api/result';",
        "import { createBaseCv } from '@/base-cv/actions';",
        'export type { Account, ApiClient };',
        'export const used = [describeError, failure, createBaseCv];',
      ].join('\n'),
    );

    expect(await problems('src/forms/example.tsx', code)).toEqual([]);
  });

  it('no aplica al código de servidor', async () => {
    const code =
      "import { serverApi } from '@/api/server';\nexport const api = serverApi;\nexport const url = process.env.API_URL;";

    expect(await problems('app/example/page.tsx', code)).toEqual([]);
  });

  it('el mensaje dice qué hacer en su lugar', async () => {
    const [message] = await problems('src/forms/example.tsx', client("import { serverApi } from '@/api/server';"));

    expect(message).toContain('componente de servidor');
    expect(message).toContain('front/AGENTS.md');
  });
});
