'use client';

import type { CvContent } from '@/api/client';
import { CvTextField } from '../cv-text-field';
import { DateRangeField } from '../dates/date-range-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { BulletList } from '../items/bullet-list';
import { ItemList } from '../items/item-list';
import { countFilled, placedName, removalQuestion } from '../items/removal-question';

type Education = CvContent['education'][number];

const emptyEducation = (): Education => ({
  id: crypto.randomUUID(),
  degree: '',
  institution: '',
  dates: { start: null, end: null, current: false },
  bullets: [],
});

const confirmRemoval = ({ degree, institution, bullets }: Education) =>
  removalQuestion(
    placedName(degree, institution) || 'este estudio',
    countFilled(bullets.map(({ text }) => text)),
    'bullet',
  );

export function EducationSection() {
  const [education, changeEducation] = useSection('education');

  return (
    <EditorSection path="education" title="Educación">
      {education.length === 0 && (
        <p className="body-6 text-text-secondary">Cargá tus estudios, del más reciente al más antiguo.</p>
      )}
      <ItemList
        noun="estudio"
        items={education}
        onChange={changeEducation}
        create={emptyEducation}
        addAt="start"
        confirmRemoval={confirmRemoval}
      >
        {(item, { index, change }) => {
          const path = `education.${index}`;
          return (
            <>
              <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
                <CvTextField
                  path={`${path}.degree`}
                  label="Título o carrera"
                  missing="Falta el título o la carrera."
                  value={item.degree}
                  onChange={(degree) => change((current) => ({ ...current, degree }))}
                />
                <CvTextField
                  path={`${path}.institution`}
                  label="Institución"
                  missing="Falta la institución."
                  value={item.institution}
                  onChange={(institution) => change((current) => ({ ...current, institution }))}
                />
                <CvTextField
                  path={`${path}.area`}
                  label="Área"
                  value={item.area}
                  onChange={(area) => change((current) => ({ ...current, area }))}
                />
              </div>
              <DateRangeField
                path={`${path}.dates`}
                value={item.dates}
                onChange={(update) => change((current) => ({ ...current, dates: update(current.dates) }))}
                currentLabel="En curso"
              />
              <BulletList
                path={`${path}.bullets`}
                bullets={item.bullets}
                onChange={(update) => change((current) => ({ ...current, bullets: update(current.bullets) }))}
              />
            </>
          );
        }}
      </ItemList>
    </EditorSection>
  );
}
