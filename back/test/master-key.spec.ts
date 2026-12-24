import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/config/index.js';
import { MasterKey } from '../src/llm/master-key.js';
import { captureOutput } from './output.js';

vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof fs>();
  return { ...actual, rename: vi.fn(actual.rename) };
});

const DAMAGED = Buffer.from('media clave');
const HEALTHY = Buffer.alloc(32, 7);

describe('Dos procesos que encuentran la clave maestra dañada', () => {
  let secretsDir: string;
  let file: string;
  const asideFiles = () => readdirSync(secretsDir).filter((name) => name !== 'master.key');

  /** Lo que hace el otro proceso después de que este leyó el archivo dañado y antes de que lo aparte. */
  async function readWhile(other: () => void): Promise<Buffer> {
    const { rename } = await vi.importActual<typeof fs>('node:fs/promises');
    vi.mocked(fs.rename).mockImplementationOnce((from, to) => {
      other();
      return rename(from, to);
    });
    return new MasterKey(loadConfig({ ...process.env, SECRETS_DIR: secretsDir })).read();
  }

  beforeEach(() => {
    captureOutput();
    secretsDir = mkdtempSync(path.join(tmpdir(), 'apply-lane-secrets-'));
    file = path.join(secretsDir, 'master.key');
    writeFileSync(file, DAMAGED);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(secretsDir, { recursive: true, force: true });
  });

  it('si el otro ya la reemplazó, se queda con la nueva', async () => {
    const key = await readWhile(() => writeFileSync(file, HEALTHY));

    expect(key).toEqual(HEALTHY);
    expect(readFileSync(file)).toEqual(HEALTHY);
    expect(asideFiles()).toEqual([]);
  });

  it('si el otro la apartó y todavía no hizo la nueva, la hace este', async () => {
    const key = await readWhile(() => rmSync(file));

    expect(key).toHaveLength(32);
    expect(readFileSync(file)).toEqual(key);
    expect(asideFiles()).toEqual([]);
  });
});
