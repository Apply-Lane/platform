import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/next-env.d.ts',
      'back/src/generated/**',
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
  },
  // Reglas de Next (incluye React y hooks) solo para la web.
  ...nextVitals.map((config) => ({ ...config, files: ['front/**/*.{ts,tsx}'] })),
  {
    files: ['front/**/*.{ts,tsx}'],
    settings: { next: { rootDir: 'front' } },
  },
);
