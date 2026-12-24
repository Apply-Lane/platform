'use client';

import { useState } from 'react';
import type { BaseCv } from '@/api/client';
import type { SaveContent } from './autosave';
import { useCvSessions } from './cv-sessions';
import { EditorProvider } from './editor-context';
import { EditorLayout } from './editor-layout';
import { LeaveGuard } from './leave-guard';
import { CvPreview } from './preview/cv-preview';
import { SaveStatus } from './save-status';
import { EDITOR_SECTIONS } from './sections';

export function CvEditor({ cv, save }: { cv: BaseCv; save: SaveContent }) {
  const { open } = useCvSessions();
  const [session] = useState(() => open(cv, save));

  return (
    <EditorProvider session={session} language={cv.language}>
      <EditorLayout
        toolbar={<SaveStatus />}
        form={EDITOR_SECTIONS.map((Section, index) => (
          <Section key={index} />
        ))}
        preview={<CvPreview />}
      />
      <LeaveGuard />
    </EditorProvider>
  );
}
