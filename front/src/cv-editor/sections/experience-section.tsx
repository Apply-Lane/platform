'use client';

import type { CvContent } from '@/api/client';
import { CvTextField } from '../cv-text-field';
import { DateRangeField } from '../dates/date-range-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { BulletList } from '../items/bullet-list';
import { ItemList } from '../items/item-list';

type Job = CvContent['experience'][number];

const emptyJob = (): Job => ({
  id: crypto.randomUUID(),
  role: '',
  company: '',
  dates: { start: null, end: null, current: false },
  bullets: [],
});

/** Provisorio: si alcanza con deshacer (T07, #23), DS01 (#70) puede sacar la confirmación. */
function confirmRemoval({ role, company, bullets }: Job) {
  const count = bullets.filter(({ text }) => text.trim()).length;
  if (count === 0) return undefined;
  const name = [role.trim() && `«${role.trim()}»`, company.trim()].filter(Boolean).join(' en ');
  return {
    title: `¿Borrar ${name || 'este puesto'}?`,
    text: `${count === 1 ? 'Se borra también su bullet' : `Se borran también sus ${count} bullets`}. No se puede deshacer.`,
  };
}

export function ExperienceSection() {
  const [experience, changeExperience] = useSection('experience');

  return (
    <EditorSection title="Experiencia">
      {experience.length === 0 && (
        <p className="body-6 text-text-secondary">Cargá tus puestos, del más reciente al más antiguo.</p>
      )}
      <ItemList
        noun="puesto"
        items={experience}
        onChange={changeExperience}
        create={emptyJob}
        addAt="start"
        confirmRemoval={confirmRemoval}
      >
        {(job, { index, change }) => {
          const path = `experience.${index}`;
          return (
            <>
              <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
                <CvTextField
                  path={`${path}.role`}
                  label="Título del puesto"
                  missing="Falta el título del puesto."
                  value={job.role}
                  onChange={(role) => change((current) => ({ ...current, role }))}
                />
                <CvTextField
                  path={`${path}.company`}
                  label="Empresa"
                  missing="Falta la empresa."
                  value={job.company}
                  onChange={(company) => change((current) => ({ ...current, company }))}
                />
                <CvTextField
                  path={`${path}.location`}
                  label="Ubicación"
                  value={job.location}
                  onChange={(location) => change((current) => ({ ...current, location }))}
                />
              </div>
              <DateRangeField
                path={`${path}.dates`}
                value={job.dates}
                onChange={(update) => change((current) => ({ ...current, dates: update(current.dates) }))}
                currentLabel="Trabajo actual"
                missingStart="Falta la fecha de inicio."
              />
              <BulletList
                path={`${path}.bullets`}
                bullets={job.bullets}
                onChange={(update) => change((current) => ({ ...current, bullets: update(current.bullets) }))}
              />
            </>
          );
        }}
      </ItemList>
    </EditorSection>
  );
}
