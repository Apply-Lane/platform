'use client';

import { useRef, useState } from 'react';
import type { CvContent } from '@/api/client';
import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { CvTextField } from '../cv-text-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';

type Contact = CvContent['contact'];

export function ContactSection() {
  const [contact, changeContact] = useSection('contact');
  const set = (field: Exclude<keyof Contact, 'links'>) => (value: string) =>
    changeContact((current) => ({ ...current, [field]: value }));

  return (
    <EditorSection title="Contacto">
      <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
        <CvTextField
          path="contact.fullName"
          label="Nombre completo"
          autoComplete="name"
          value={contact.fullName}
          onChange={set('fullName')}
        />
        <CvTextField path="contact.headline" label="Título" value={contact.headline} onChange={set('headline')} />
        <CvTextField
          path="contact.email"
          label="Email"
          inputMode="email"
          autoComplete="email"
          value={contact.email}
          onChange={set('email')}
          warning="No parece un email completo. Revisalo; el resto se guarda igual."
        />
        <CvTextField
          path="contact.phone"
          label="Teléfono"
          inputMode="tel"
          autoComplete="tel"
          value={contact.phone}
          onChange={set('phone')}
          warning="No parece un teléfono. Revisalo: lleva entre 7 y 15 números."
        />
        <CvTextField path="contact.location" label="Ubicación" value={contact.location} onChange={set('location')} />
      </div>
      <Links
        links={contact.links}
        onChange={(update) => changeContact((current) => ({ ...current, links: update(current.links) }))}
      />
    </EditorSection>
  );
}

type LinkList = Contact['links'];

function Links({ links, onChange }: { links: LinkList; onChange: (update: (links: LinkList) => LinkList) => void }) {
  const [added, setAdded] = useState<string>();
  const addButton = useRef<HTMLDivElement>(null);

  function add() {
    const id = crypto.randomUUID();
    setAdded(id);
    onChange((current) => [...current, { id, label: '', url: '' }]);
  }

  function remove(id: string) {
    onChange((current) => current.filter((link) => link.id !== id));
    addButton.current?.querySelector('button')?.focus();
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-100">
      <legend className="mb-50 title-4 text-text-primary">Links</legend>
      {links.map(({ id, url }, index) => (
        <div key={id} className="flex items-start gap-75">
          <CvTextField
            path={`contact.links.${index}.url`}
            label={`Link ${index + 1}`}
            hideLabel
            inputMode="url"
            placeholder="linkedin.com/in/tu-usuario"
            autoFocus={id === added}
            value={url}
            onChange={(next) =>
              onChange((current) => current.map((link) => (link.id === id ? { ...link, url: next } : link)))
            }
            warning="No parece un link. Usá una dirección completa, que empiece con https:// o con el dominio."
          />
          <button
            type="button"
            aria-label={`Quitar link ${index + 1}`}
            onClick={() => remove(id)}
            className="flex size-500 shrink-0 items-center justify-center rounded-full text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-secondary-hover active:scale-[.98]"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
      <div ref={addButton}>
        <Button variant="secondary" onClick={add}>
          <Icon name="plus" size={16} />
          Agregar link
        </Button>
      </div>
    </fieldset>
  );
}
