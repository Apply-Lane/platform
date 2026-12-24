'use client';

import type { CvContent } from '@/api/client';
import { CvLinkField } from '../cv-link-field';
import { CvNamesField } from '../cv-names-field';
import { CvTextField } from '../cv-text-field';
import { DateRangeField } from '../dates/date-range-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { BulletList } from '../items/bullet-list';
import { ItemList } from '../items/item-list';
import { countFilled, placedName, removalQuestion } from '../items/removal-question';

type Project = CvContent['projects'][number];

const emptyProject = (): Project => ({ id: crypto.randomUUID(), name: '', technologies: [], bullets: [] });

const confirmRemoval = ({ name, bullets }: Project) =>
  removalQuestion(placedName(name) || 'este proyecto', countFilled(bullets.map(({ text }) => text)), 'bullet');

export function ProjectsSection() {
  const [projects, changeProjects] = useSection('projects');

  return (
    <EditorSection path="projects" title="Proyectos">
      {projects.length === 0 && (
        <p className="body-6 text-text-secondary">Cargá proyectos propios, de estudio o de código abierto.</p>
      )}
      <ItemList
        noun="proyecto"
        items={projects}
        onChange={changeProjects}
        create={emptyProject}
        addAt="start"
        confirmRemoval={confirmRemoval}
      >
        {(project, { index, change }) => {
          const path = `projects.${index}`;
          return (
            <>
              <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
                <CvTextField
                  path={`${path}.name`}
                  label="Nombre del proyecto"
                  missing="Falta el nombre del proyecto."
                  value={project.name}
                  onChange={(name) => change((current) => ({ ...current, name }))}
                />
                <CvLinkField
                  path={`${path}.url`}
                  label="Link"
                  value={project.url}
                  onChange={(url) => change((current) => ({ ...current, url }))}
                />
              </div>
              <CvNamesField
                path={`${path}.technologies`}
                label="Tecnologías"
                value={project.technologies}
                onChange={(technologies) => change((current) => ({ ...current, technologies }))}
              />
              <DateRangeField
                path={`${path}.dates`}
                value={project.dates}
                onChange={(update) => change((current) => ({ ...current, dates: update(current.dates) }))}
                currentLabel="En curso"
              />
              <BulletList
                path={`${path}.bullets`}
                bullets={project.bullets}
                onChange={(update) => change((current) => ({ ...current, bullets: update(current.bullets) }))}
              />
            </>
          );
        }}
      </ItemList>
    </EditorSection>
  );
}
