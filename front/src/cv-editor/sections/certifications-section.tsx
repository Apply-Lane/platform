'use client';

import type { CvContent } from '@/api/client';
import { CvLinkField } from '../cv-link-field';
import { CvTextField } from '../cv-text-field';
import { DateField, OUT_OF_RANGE } from '../dates/date-field';
import { useFieldProblem, useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { ItemList, type ItemActions } from '../items/item-list';

type Certification = CvContent['certifications'][number];

const emptyCertification = (): Certification => ({ id: crypto.randomUUID(), name: '' });

export function CertificationsSection() {
  const [certifications, changeCertifications] = useSection('certifications');

  return (
    <EditorSection path="certifications" title="Certificaciones">
      {certifications.length === 0 && (
        <p className="body-6 text-text-secondary">Cargá tus certificaciones, de la más reciente a la más antigua.</p>
      )}
      <ItemList
        noun="certificación"
        items={certifications}
        onChange={changeCertifications}
        create={emptyCertification}
        addAt="start"
      >
        {(certification, actions) => <CertificationFields certification={certification} {...actions} />}
      </ItemList>
    </EditorSection>
  );
}

function CertificationFields({
  certification: { name, issuer, date, url },
  index,
  change,
}: { certification: Certification } & ItemActions<Certification>) {
  const path = `certifications.${index}`;
  const dateProblem = useFieldProblem(`${path}.date`, { warning: OUT_OF_RANGE });
  const set = (next: Partial<Certification>) => change((current) => ({ ...current, ...next }));

  return (
    <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
      <CvTextField
        path={`${path}.name`}
        label="Nombre de la certificación"
        missing="Falta el nombre de la certificación."
        value={name}
        onChange={(next) => set({ name: next })}
      />
      <CvTextField
        path={`${path}.issuer`}
        label="Emitida por"
        value={issuer}
        onChange={(next) => set({ issuer: next })}
      />
      <DateField
        path={`${path}.date`}
        label="Fecha de emisión"
        name="de emisión"
        value={date}
        onChange={(next) => set({ date: next })}
        problem={dateProblem}
      />
      <CvLinkField path={`${path}.url`} label="Link" value={url} onChange={(next) => set({ url: next })} />
    </div>
  );
}
