'use client';

import { useState } from 'react';
import type { BaseCv } from '@/api/client';
import { useCvSessions } from './cv-sessions';
import { EditorProvider } from './editor-context';
import { EditorLayout } from './editor-layout';
import { LeaveGuard } from './leave-guard';
import { CvPreview } from './preview/cv-preview';
import { EDITOR_SECTIONS } from './sections';
import { EditorToolbar } from './toolbar';

export function CvEditor({ cv }: { cv: BaseCv }) {
  const { open } = useCvSessions();
  const [session] = useState(() => open(cv));

  return (
    <EditorProvider session={session} cv={cv}>
      <EditorLayout
        toolbar={<EditorToolbar />}
        form={EDITOR_SECTIONS.map((Section, index) => (
          <Section key={index} />
        ))}
        preview={<CvPreview />}
      />
      <LeaveGuard />
    </EditorProvider>
  );
}
