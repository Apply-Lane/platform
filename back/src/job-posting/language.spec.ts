import { describe, expect, it } from 'vitest';
import { detectLanguage } from './language.js';

describe('Idioma de una oferta', () => {
  it.each([
    ['es', 'Buscamos una persona para el equipo de pagos, con experiencia en Node y PostgreSQL.'],
    ['en', 'We are looking for a backend engineer to join our payments team.'],
    [
      'es',
      'Backend Developer Ssr. Stack: Node, React, AWS. Trabajo remoto para la región. Daily standups y code review.',
    ],
    ['en', 'Senior Engineer at Banco de la Nación. You will work with the data team in Buenos Aires.'],
    ['es', 'Node, React, AWS'],
  ])('%s: %s', (language, text) => {
    expect(detectLanguage(text)).toBe(language);
  });
});
