'use client';

import { CvTextField } from '../cv-text-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';

export function SummarySection() {
  const [summary, changeSummary] = useSection('summary');

  return (
    <EditorSection path="summary" item={summary?.id} title="Resumen">
      <CvTextField
        path="summary.text"
        label="Resumen"
        hideLabel
        multiline
        value={summary?.text}
        onChange={(text) => changeSummary((current) => ({ id: current?.id ?? crypto.randomUUID(), text }))}
      />
    </EditorSection>
  );
}
