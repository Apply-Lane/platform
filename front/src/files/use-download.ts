'use client';

import { useRef, useState } from 'react';
import type { ActionError } from '@/api/result';
import { downloadFile } from './download-file';

export interface Download {
  download: (url: string) => void;
  pending: boolean;
  error: ActionError | undefined;
}

/** Una descarga con su estado y su error inline. */
export function useDownload(): Download {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ActionError>();
  const busy = useRef(false);

  function download(url: string) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    void downloadFile(url).then((failed) => {
      busy.current = false;
      setPending(false);
      setError(failed);
    });
  }

  return { download, pending, error };
}
