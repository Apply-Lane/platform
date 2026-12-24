import { useRef, useState } from 'react';
import { useDownload } from '@/files/use-download';
import { useEditor } from '../editor-context';
import { exportCv, type ExportOutcome } from './export-cv';

export function useExport() {
  const { session, save } = useEditor();
  const file = useDownload();
  const [exporting, setExporting] = useState(false);
  const [outcome, setOutcome] = useState<ExportOutcome>();
  const busy = useRef(false);

  async function start() {
    if (busy.current || file.pending) return;
    busy.current = true;
    setExporting(true);
    const result = await exportCv(session);
    if (result.type === 'exported') file.download(result.url);
    setOutcome(result);
    setExporting(false);
    busy.current = false;
  }

  function error(): string | undefined {
    if (exporting) return undefined;
    if (outcome?.type !== 'failed') return file.error?.message;
    // Ya se guardó: el aviso no corre más.
    if (outcome.unsaved && save.status === 'saved') return undefined;
    return outcome.message;
  }

  return { start: () => void start(), pending: exporting || file.pending, error: error() };
}
