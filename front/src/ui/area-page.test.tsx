import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { areas } from '@/shell/areas';
import { AreaPage } from './area-page';

afterEach(cleanup);

describe('AreaPage', () => {
  it.each(areas.map((s) => [s.label, s] as const))(
    '%s muestra su título, su estado vacío y la acción siguiente',
    (_, area) => {
      render(<AreaPage area={area} />);

      expect(screen.getByRole('heading', { level: 1, name: area.label })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: area.empty.title })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: area.primaryAction })).toBeDisabled();
    },
  );
});

// [PRUEBA #56] cambio solo en un test del front.
