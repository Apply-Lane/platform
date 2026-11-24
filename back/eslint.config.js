import js from '@eslint/js';
import globals from 'globals';
import path from 'node:path';
import tseslint from 'typescript-eslint';
import architecture from './eslint/architecture.js';

const src = path.join(import.meta.dirname, 'src');
const schema = path.join(import.meta.dirname, 'prisma/schema.prisma');
const noCycles =
  'Sin dependencias circulares entre módulos: si dos módulos se necesitan, uno de los dos sobra o falta un tercero que orqueste (ADR-0006).';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'src/generated/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node } } },
  {
    files: ['src/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { 'apply-lane': architecture },
    rules: {
      'apply-lane/module-boundaries': ['error', { root: src, internal: { generated: 'prisma' } }],
      'apply-lane/table-owner': ['error', { root: src, schema }],
      // Fuera de src/ leen el entorno solo la configuración de herramientas: prisma.config.ts (la CLI
      // de Prisma, que corre `generate` sin base) y los tests, que arman el entorno de la app.
      'apply-lane/config-access': ['error', { root: src, module: 'config' }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@nestjs/common',
              importNames: ['forwardRef'],
              message: noCycles,
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "MemberExpression[property.name='forwardRef']", message: noCycles },
      ],
    },
  },
);
