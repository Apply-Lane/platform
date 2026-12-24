'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { CvContent } from '@/api/client';
import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import { afterPress } from '../after-press';
import { CvTextField } from '../cv-text-field';
import { DateRangeField } from '../dates/date-range-field';
import { useEditor, useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { BulletList } from '../items/bullet-list';
import { FreshContext } from '../items/fresh-context';
import { ItemButton } from '../items/item-button';
import { ItemList } from '../items/item-list';
import { countFilled, placedName, removalQuestion } from '../items/removal-question';
import { useAnnouncement } from '../items/use-announcement';
import { reveal } from '../reveal';

type CustomSection = CvContent['customSections'][number];
type SectionItem = CustomSection['items'][number];

const emptySection = (): CustomSection => ({ id: crypto.randomUUID(), title: '', items: [] });
const emptyItem = (): SectionItem => ({ id: crypto.randomUUID(), title: '', bullets: [] });

/** Con cualquier elemento, aunque esté vacío (T06b). */
const sectionRemoval = ({ title, items }: CustomSection) =>
  removalQuestion(placedName(title) || 'esta sección', items.length, 'elemento');

/** Cómo la nombran sus botones: por el título, y con su número entre las del usuario si otra se llama igual. */
function nameAmong(sections: CustomSection[], index: number): string {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const { title } = sections[index]!;
  const repeated = sections.filter((section) => same(section.title, title)).length > 1;
  return `${placedName(title) || 'sin título'}${repeated ? ` (${index + 1})` : ''}`;
}

const itemRemoval = ({ title, subtitle, bullets }: SectionItem) =>
  removalQuestion(
    placedName(title, subtitle) || 'este elemento',
    countFilled(bullets.map(({ text }) => text)),
    'bullet',
  );

/** Las que suma el usuario, cada una en su tarjeta, y dónde sumar otra. */
export function CustomSections() {
  const [sections, changeSections] = useSection('customSections');
  const [fresh, setFresh] = useState<string>();
  const [removing, setRemoving] = useState<{ section: CustomSection; title: string; text: string }>();
  const { announce, announcement } = useAnnouncement();
  const addButton = useRef<HTMLDivElement>(null);

  function add() {
    const section = emptySection();
    // El foco va a su título, que no está en la página hasta que React la actualiza.
    flushSync(() => {
      setFresh(section.id);
      changeSections((current) => [...current, section]);
    });
    reveal(section.id);
  }

  function remove({ id, title }: CustomSection) {
    const index = sections.findIndex((section) => section.id === id);
    const next = sections[index + 1] ?? sections[index - 1];
    // Con el diálogo todavía abierto, nada fuera de él puede tomar el foco.
    flushSync(() => {
      setRemoving(undefined);
      announce(`Borraste la sección ${placedName(title) || 'sin título'}.`);
      changeSections((current) => current.filter((section) => section.id !== id));
    });
    if (next) reveal(next.id);
    else addButton.current?.querySelector('button')?.focus();
  }

  return (
    <>
      {sections.map((section, index) => (
        <CustomSectionCard
          key={section.id}
          section={section}
          index={index}
          name={nameAmong(sections, index)}
          fresh={section.id === fresh}
          onTitleLeft={() => setFresh((current) => (current === section.id ? undefined : current))}
          onChange={(update) =>
            changeSections((current) => current.map((other) => (other.id === section.id ? update(other) : other)))
          }
          onRemove={() => {
            const question = sectionRemoval(section);
            if (question) setRemoving({ section, ...question });
            else remove(section);
          }}
        />
      ))}
      <EditorSection path="customSections" title="Otras secciones">
        <p className="body-6 text-text-secondary">
          Para lo que no entra en las de arriba, como voluntariado, publicaciones o premios. Le ponés el título que
          quieras.
        </p>
        <div ref={addButton}>
          <Button variant="secondary" onClick={add}>
            <Icon name="plus" size={16} />
            Agregar sección
          </Button>
        </div>
        {announcement}
      </EditorSection>
      {removing && (
        <ConfirmDialog
          title={removing.title}
          text={removing.text}
          action="Borrar sección"
          onConfirm={() => remove(removing.section)}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </>
  );
}

function CustomSectionCard({
  section: { id, title, items },
  index,
  name,
  fresh,
  onTitleLeft,
  onChange,
  onRemove,
}: {
  section: CustomSection;
  index: number;
  /** Cómo la nombran sus botones. */
  name: string;
  /** Recién agregada: que le falte el título no se marca hasta salir del campo. */
  fresh: boolean;
  onTitleLeft: () => void;
  onChange: (update: (section: CustomSection) => CustomSection) => void;
  onRemove: () => void;
}) {
  const { language } = useEditor();
  const path = `customSections.${index}` as const;
  const titled = title.trim() !== '';

  return (
    <EditorSection
      path={path}
      item={id}
      title={titled ? <span lang={language}>{title}</span> : 'Sección sin título'}
      action={<ItemButton icon="trash" label={`Borrar sección ${name}`} onClick={onRemove} />}
    >
      <FreshContext value={fresh}>
        <div onBlur={() => fresh && afterPress(onTitleLeft)}>
          <CvTextField
            path={`${path}.title`}
            label="Título de la sección"
            missing="Falta el título. Sin él, la sección no sale en el CV."
            value={title}
            onChange={(next) => onChange((current) => ({ ...current, title: next }))}
          />
        </div>
      </FreshContext>
      <ItemList
        noun="elemento"
        of={titled ? name : `la sección ${name}`}
        items={items}
        onChange={(update) => onChange((current) => ({ ...current, items: update(current.items) }))}
        create={emptyItem}
        addAt="start"
        confirmRemoval={itemRemoval}
      >
        {(item, { index: itemIndex, change }) => {
          const itemPath = `${path}.items.${itemIndex}`;
          return (
            <>
              <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
                <CvTextField
                  path={`${itemPath}.title`}
                  label="Título del elemento"
                  missing="Falta el título del elemento."
                  value={item.title}
                  onChange={(next) => change((current) => ({ ...current, title: next }))}
                />
                <CvTextField
                  path={`${itemPath}.subtitle`}
                  label="Organización, evento o medio"
                  value={item.subtitle}
                  onChange={(subtitle) => change((current) => ({ ...current, subtitle }))}
                />
              </div>
              <DateRangeField
                path={`${itemPath}.dates`}
                value={item.dates}
                onChange={(update) => change((current) => ({ ...current, dates: update(current.dates) }))}
                currentLabel="En curso"
              />
              <BulletList
                path={`${itemPath}.bullets`}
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
