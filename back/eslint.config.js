import js from '@eslint/js';
import globals from 'globals';
import path from 'node:path';
import tseslint from 'typescript-eslint';
import architecture from './eslint/architecture.js';

// Rutas absolutas: las reglas funcionan igual si ESLint corre desde la raíz del repo o desde un editor.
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
    // Arquitectura del back (ADR-0006). table-owner necesita los tipos de TypeScript.
    files: ['src/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { 'apply-lane': architecture },
    rules: {
      'apply-lane/module-boundaries': ['error', { root: src, internal: { generated: 'prisma' } }],
      'apply-lane/table-owner': ['error', { root: src, schema }],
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
      // El mismo `forwardRef`, usado a través de `import * as common from '@nestjs/common'`.
      'no-restricted-syntax': ['error', { selector: "MemberExpression[property.name='forwardRef']", message: noCycles }],
    },
  },
);
