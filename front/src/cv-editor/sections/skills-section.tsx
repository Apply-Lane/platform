'use client';

import type { CvContent } from '@/api/client';
import { CvTextField } from '../cv-text-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { ItemList } from '../items/item-list';
import { countFilled, placedName, removalQuestion } from '../items/removal-question';
import { SKILL_RULES } from '../items/skill-text';
import { TextList } from '../items/text-list';

type SkillGroup = CvContent['skills'][number];

/** Con una skill ya lista para escribir, a un Tab del nombre del grupo. */
const emptyGroup = (): SkillGroup => ({
  id: crypto.randomUUID(),
  name: '',
  skills: [{ id: crypto.randomUUID(), name: '' }],
});

/** Pegar «Lenguajes: C#, Go» en un grupo vacío le pone nombre. */
function withSkills(group: SkillGroup, skills: SkillGroup['skills']): SkillGroup {
  const isEmpty = [group, ...group.skills].every(({ name }) => !name.trim());
  const [first, ...others] = skills;
  const [, name, skill] = /^([^:]+): +(.+)$/.exec(first?.name ?? '') ?? [];
  if (!isEmpty || !first || !name || !skill || others.length === 0) return { ...group, skills };
  return { ...group, name, skills: [{ ...first, name: skill }, ...others] };
}

const confirmRemoval = ({ name, skills }: SkillGroup) =>
  removalQuestion(placedName(name) || 'este grupo', countFilled(skills.map((skill) => skill.name)), 'skill');

export function SkillsSection() {
  const [groups, changeGroups] = useSection('skills');

  return (
    <EditorSection path="skills" title="Skills">
      <p className="body-6 text-text-secondary">
        Agrupalas por tema, como lenguajes o herramientas, o cargalas todas en un grupo sin nombre. Con una coma o Enter
        seguís en la próxima, y podés pegar una lista entera.
      </p>
      <ItemList noun="grupo" items={groups} onChange={changeGroups} create={emptyGroup} confirmRemoval={confirmRemoval}>
        {(group, { index, change }) => {
          const path = `skills.${index}`;
          return (
            <>
              <CvTextField
                path={`${path}.name`}
                label="Nombre del grupo"
                optional
                value={group.name}
                onChange={(name) => change((current) => ({ ...current, name }))}
              />
              <fieldset className="min-w-0">
                <legend className="mb-50 title-4 text-text-primary">Skills</legend>
                <TextList
                  noun="skill"
                  field="name"
                  path={`${path}.skills`}
                  items={group.skills}
                  onChange={(update) => change((current) => withSkills(current, update(current.skills)))}
                  rules={SKILL_RULES}
                  inline
                />
              </fieldset>
            </>
          );
        }}
      </ItemList>
    </EditorSection>
  );
}
