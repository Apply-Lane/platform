import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import tseslint from 'typescript-eslint';
import clientBoundary from './eslint/client-boundary.js';

export default tseslint.config(
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'src/api/schema.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextVitals,
  {
    // El navegador nunca llama al back: el código de cliente no importa el cliente de la API ni lee el entorno.
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: { 'apply-lane': clientBoundary },
    rules: { 'apply-lane/client-boundary': 'error' },
  },
  {
    // Una fecha formateada en el servidor sale en UTC (B01, #66): toda fecha visible pasa por <LocalDate>.
    files: ['**/*.{ts,tsx}'],
    ignores: ['src/ui/local-date.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='Intl'][property.name='DateTimeFormat']",
          message: 'Las fechas visibles se muestran con <LocalDate> (src/ui/local-date.tsx).',
        },
        {
          selector: 'CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]',
          message: 'Las fechas visibles se muestran con <LocalDate> (src/ui/local-date.tsx).',
        },
      ],
    },
  },
);
