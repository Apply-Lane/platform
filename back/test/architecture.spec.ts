import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import architecture from '../eslint/architecture.js';

const fixture = fileURLToPath(new URL('./architecture/fixture/', import.meta.url));

async function lintFixture() {
  const eslint = new ESLint({
    cwd: fixture,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.ts'],
        languageOptions: {
          parser: tseslint.parser,
          parserOptions: { project: './tsconfig.json', tsconfigRootDir: fixture },
        },
        plugins: { 'apply-lane': architecture },
        rules: {
          'apply-lane/module-boundaries': ['error', { root: 'src', internal: { generated: 'prisma' } }],
          'apply-lane/table-owner': ['error', { root: 'src', schema: 'schema.prisma' }],
          'apply-lane/config-access': ['error', { root: 'src', module: 'config' }],
        },
      },
    ],
  });
  const results = await eslint.lintFiles(['src/**/*.ts']);
  return results.flatMap((result) =>
    result.messages.map((message) => ({
      at: `${path.relative(fixture, result.filePath).split(path.sep).join('/')}:${message.line}`,
      rule: message.ruleId,
      message: message.message,
    })),
  );
}

describe('Reglas de arquitectura del back (ADR-0006 y config-access)', () => {
  let found: Awaited<ReturnType<typeof lintFixture>>;

  beforeAll(async () => {
    found = await lintFixture();
  });

  it('marcan cada violación con el nombre de su regla, y solo esas', () => {
    expect(found.map(({ at, rule }) => `${at} ${rule}`).sort()).toEqual(
      [
        'src/cv/cv.service.ts:1 apply-lane/module-boundaries',
        'src/cv/cv.service.ts:3 apply-lane/module-boundaries',
        'src/cv/cv.service.ts:21 apply-lane/table-owner',
        'src/cv/cv.service.ts:26 apply-lane/table-owner',
        'src/cv/cv.service.ts:32 apply-lane/table-owner',
        'src/cv/cv.service.ts:37 apply-lane/table-owner',
        'src/cv/cv.service.ts:37 apply-lane/table-owner',
        'src/cv/cv.service.ts:42 apply-lane/table-owner',
        'src/cv/cv.service.ts:42 apply-lane/table-owner',
        'src/cv/cv.service.ts:46 apply-lane/module-boundaries',
        'src/cv/cv.service.ts:47 apply-lane/module-boundaries',
        'src/cv/uses-root.ts:1 apply-lane/module-boundaries',
        'src/cv/reads-env.ts:1 apply-lane/config-access',
        'src/cv/reads-env.ts:4 apply-lane/config-access',
        'src/cv/reads-env.ts:5 apply-lane/config-access',
        'src/cv/reads-env.ts:6 apply-lane/config-access',
        'src/cv/reads-env.ts:7 apply-lane/config-access',
        'src/cv/cv.controller.ts:8 apply-lane/table-owner',
        'src/main.ts:2 apply-lane/module-boundaries',
      ].sort(),
    );
  });

  it('el mensaje nombra la regla, el ADR y qué hacer', () => {
    const byLine = (at: string) => found.filter((f) => f.at === at).map((f) => f.message);

    expect(byLine('src/cv/cv.service.ts:1')[0]).toMatch(
      /«\.\.\/account\/account\.service\.js».*interno del módulo «account».*«\.\.\/account\/index\.js».*apply-lane\/module-boundaries.*ADR-0006/,
    );
    expect(byLine('src/cv/cv.service.ts:3')[0]).toMatch(/interno del módulo «prisma».*«\.\.\/prisma\/index\.js»/);
    expect(byLine('src/cv/cv.service.ts:21')[0]).toMatch(
      /tabla «Account» es del módulo «account», no de «cv».*servicio que exporta.*apply-lane\/table-owner.*ADR-0006/,
    );
    expect(byLine('src/cv/cv.service.ts:37').join(' ')).toMatch(/«Orphan» no tiene módulo dueño/);
    expect(byLine('src/cv/cv.service.ts:37').join(' ')).toMatch(/«Haunted».*«ghost», que no existe/);
    expect(byLine('src/cv/cv.controller.ts:8')[0]).toMatch(/controlador no toca tablas.*servicio/);
    expect(byLine('src/cv/cv.service.ts:42').join(' ')).toMatch(/«AccountSummary» es del módulo «account»/);
    expect(byLine('src/cv/uses-root.ts:1')[0]).toMatch(/raíz de composición.*apply-lane\/module-boundaries/);
    expect(byLine('src/cv/reads-env.ts:4')[0]).toMatch(
      /Leés el entorno fuera del módulo «config».*AppConfig.*esquema de «config\/config\.ts».*apply-lane\/config-access/,
    );
  });
});
