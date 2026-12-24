'use client';

import type { CvContent } from '@/api/client';
import { CvLinkField } from '../cv-link-field';
import { CvTextField } from '../cv-text-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { ItemList } from '../items/item-list';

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
      <fieldset className="min-w-0">
        <legend className="mb-50 title-4 text-text-primary">Links</legend>
        <ItemList
          noun="link"
          nested
          items={contact.links}
          onChange={(update) => changeContact((current) => ({ ...current, links: update(current.links) }))}
          create={() => ({ id: crypto.randomUUID(), label: '', url: '' })}
        >
          {({ url }, { index, change }) => (
            <CvLinkField
              path={`contact.links.${index}.url`}
              label={`Link ${index + 1}`}
              hideLabel
              placeholder="linkedin.com/in/tu-usuario"
              value={url}
              onChange={(next) => change((current) => ({ ...current, url: next }))}
            />
          )}
        </ItemList>
      </fieldset>
    </EditorSection>
  );
}
