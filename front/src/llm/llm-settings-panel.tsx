'use client';

import { useState } from 'react';
import type { LlmCheck, LlmSettings, LlmStatus } from '@/api/client';
import type { FormAction } from '@/api/result';
import { LlmSettingsForm } from './llm-settings-form';
import { SavedLlmSettings } from './saved-llm-settings';

export function LlmSettingsPanel({
  settings,
  checkAction,
  saveAction,
  deleteAction,
}: {
  settings: LlmSettings | null;
  checkAction: FormAction<LlmCheck>;
  saveAction: FormAction<LlmStatus>;
  deleteAction: FormAction<unknown>;
}) {
  const [deleted, setDeleted] = useState(false);
  return (
    <>
      {settings && (
        <SavedLlmSettings settings={settings} deleteAction={deleteAction} onDeleted={() => setDeleted(true)} />
      )}
      <LlmSettingsForm
        settings={settings}
        checkAction={checkAction}
        saveAction={saveAction}
        justDeleted={deleted && !settings}
        onSaved={() => setDeleted(false)}
      />
    </>
  );
}
