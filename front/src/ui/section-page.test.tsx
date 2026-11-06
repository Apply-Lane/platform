import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { sections } from '@/shell/sections';
import { SectionPage } from './section-page';

afterEach(cleanup);

describe('SectionPage', () => {
  it.each(sections.map((s) => [s.label, s] as const))('%s muestra su título, su estado vacío y la acción siguiente', (_, section) => {
    render(<SectionPage section={section} />);

    expect(screen.getByRole('heading', { level: 1, name: section.label })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: section.empty.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: section.primaryAction })).toBeDisabled();
  });
});
