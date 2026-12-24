import { expect, it } from 'vitest';
import type { SaveState } from '../autosave';
import { emptyContent } from '../test-content';
import { exportProblem } from './export-problem';

const saving = (status: SaveState['status']): SaveState => ({
  status,
  checked: emptyContent,
  warnings: [],
  errors: {},
});

it('lo que faltaba guardar deja de avisarse al guardarse, y si termina en conflicto cambia qué hacer', () => {
  const unsaved = { status: 'unsaved' } as const;

  expect(exportProblem(unsaved, saving('retrying'))).toContain('Cuando se guarden, volvé a exportar.');
  expect(exportProblem(unsaved, saving('saved'))).toBeUndefined();
  expect(exportProblem(unsaved, saving('conflict'))).toContain('Después de recargar el CV');
});
