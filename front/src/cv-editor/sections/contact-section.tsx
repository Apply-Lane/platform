'use client';

import { useRef, useState } from 'react';
import type { CvContent } from '@/api/client';
import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { CvLinkField } from '../cv-link-field';
import { CvTextField } from '../cv-text-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';

type Contact = CvContent['contact'];

export function ContactSection() {
  const [contact, changeContact] = useSection('contact');
  const set = (field: Exclude<keyof Contact, 'links'>) => (value: string) =>
    changeContact((current) => ({ ...current, [field]: value }));

  return (
    <EditorSection path="contact" title="Contacto">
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
          warning="No parece un email completo. Se guarda igual."
        />
        <CvTextField
          path="contact.phone"
          label="Teléfono"
          inputMode="tel"
          autoComplete="tel"
          value={contact.phone}
          onChange={set('phone')}
          warning="No parece un teléfono: lleva entre 7 y 15 números. Se guarda igual."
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
  const [removed, setRemoved] = useState('');
  const addButton = useRef<HTMLDivElement>(null);

  function add() {
    const id = crypto.randomUUID();
    setAdded(id);
    setRemoved('');
    onChange((current) => [...current, { id, label: '', url: '' }]);
  }

  function remove(id: string, number: number) {
    onChange((current) => current.filter((link) => link.id !== id));
    const left = links.length - 1;
    setRemoved(`Se quitó el link ${number}. ${left === 1 ? 'Queda 1' : `Quedan ${left}`}.`);
    addButton.current?.querySelector('button')?.focus();
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-100">
      <legend className="mb-50 title-4 text-text-primary">Links</legend>
      {links.map(({ id, url }, index) => (
        <div key={id} data-item={id} className="flex items-start gap-75">
          <CvLinkField
            path={`contact.links.${index}.url`}
            label={`Link ${index + 1}`}
            hideLabel
            placeholder="linkedin.com/in/tu-usuario"
            autoFocus={id === added}
            value={url}
            onChange={(next) =>
              onChange((current) => current.map((link) => (link.id === id ? { ...link, url: next } : link)))
            }
          />
          <button
            type="button"
            aria-label={`Quitar link ${index + 1}`}
            onClick={() => remove(id, index + 1)}
            className="flex size-500 shrink-0 items-center justify-center rounded-full text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-secondary-hover active:scale-[.98]"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
      <p role="status" className="sr-only">
        {removed}
      </p>
      <div ref={addButton}>
        <Button variant="secondary" onClick={add}>
          <Icon name="plus" size={16} />
          Agregar link
        </Button>
      </div>
    </fieldset>
  );
}
