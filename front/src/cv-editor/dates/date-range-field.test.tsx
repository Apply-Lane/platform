import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { useSection } from '../editor-context';
import { mockEditorPage, renderInEditor } from '../test-editor';
import { DateField } from './date-field';
import { DateRangeField } from './date-range-field';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

type Project = CvContent['projects'][number];
type Certification = CvContent['certifications'][number];

const change =
  <Item,>(update: (item: Item) => Item) =>
  ([first, ...rest]: Item[]) => [update(first!), ...rest];

/** Como las secciones de T06: el rango de un proyecto y la fecha de una certificación son opcionales. */
function Dates() {
  const [[project], changeProjects] = useSection('projects');
  const [[certification], changeCertifications] = useSection('certifications');
  return (
    <>
      <DateRangeField
        path="projects.0.dates"
        value={project!.dates}
        onChange={(update) =>
          changeProjects(change<Project>((current) => ({ ...current, dates: update(current.dates) })))
        }
        currentLabel="En curso"
      />
      <DateField
        path="date"
        label="Fecha"
        name="de la certificación"
        value={certification!.date}
        onChange={(date) => changeCertifications(change<Certification>((current) => ({ ...current, date })))}
      />
    </>
  );
}

it('un rango y una fecha opcionales se cargan desde cero y se vacían', async () => {
  const { content } = renderInEditor(<Dates />, {
    projects: [{ id: 'p', name: 'Ejemplo', technologies: [], bullets: [] }],
    certifications: [{ id: 'c', name: 'Ejemplo' }],
  });
  const year = screen.getByLabelText('Año de la certificación');

  await userEvent.type(screen.getByLabelText('Año de fin'), '2024');
  expect(content().projects[0]!.dates).toEqual({ start: null, end: '2024', current: false });
  await userEvent.click(screen.getByRole('checkbox', { name: 'En curso' }));
  expect(content().projects[0]!.dates).toEqual({ start: null, end: null, current: true });

  await userEvent.type(year, '2023');
  expect(content().certifications[0]!.date).toBe('2023');
  await userEvent.clear(year);
  expect(content().certifications[0]!.date).toBeUndefined();
});
