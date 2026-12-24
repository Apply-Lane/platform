/** Junta todo lo que el proceso escribe en stdout y stderr. Se libera con `vi.restoreAllMocks()`. */
export function captureOutput() {
  const stdout: string[] = [];
  const stderr: string[] = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    stdout.push(String(chunk));
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk: string | Uint8Array) => {
    stderr.push(String(chunk));
    return true;
  });
  const lines = () =>
    stdout
      .join('')
      .split('\n')
      .filter((line) => line.trim() !== '');
  return {
    clear: () => {
      stdout.length = 0;
      stderr.length = 0;
    },
    lines,
    records: () => lines().map((line) => JSON.parse(line) as Record<string, unknown>),
    all: () => stdout.join('') + stderr.join(''),
    stderr: () => stderr.join(''),
  };
}
