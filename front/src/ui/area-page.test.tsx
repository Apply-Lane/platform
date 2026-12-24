import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { areas, type Area } from '@/shell/areas';
import { AreaPage } from './area-page';

afterEach(cleanup);

describe('AreaPage', () => {
  it.each(areas.map((s): [string, Area] => [s.label, s]))(
    '%s muestra su título, su estado vacío y la acción siguiente',
    (_, area) => {
      render(<AreaPage area={area} />);

      expect(screen.getByRole('heading', { level: 1, name: area.label })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: area.empty.title })).toBeInTheDocument();
      if (area.primaryActionHref) {
        expect(screen.getByRole('link', { name: area.primaryAction })).toHaveAttribute('href', area.primaryActionHref);
      } else {
        expect(screen.getByRole('button', { name: area.primaryAction })).toBeDisabled();
      }
    },
  );
});
