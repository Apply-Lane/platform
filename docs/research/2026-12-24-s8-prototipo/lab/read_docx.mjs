// Lector propio de DOCX: yauzl lee el ZIP y saxes el XML, los dos en streaming y con límites.
import { posix } from 'node:path';
import { SaxesParser } from 'saxes';
import yauzl from 'yauzl';

export const DOCX_LIMITS = { entries: 2_000, entryBytes: 10 * 1024 * 1024, totalBytes: 20 * 1024 * 1024, depth: 200 };

export class RejectedFile extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export async function readDocx(buffer, limits = DOCX_LIMITS) {
  const parts = await openParts(buffer, limits);
  const main = relationships(await parts.text('_rels/.rels')).find(({ type }) => type.endsWith('/officeDocument'));
  const path = main && posix.join('.', main.target.replace(/^\//, ''));
  if (!path || !parts.has(path)) throw new RejectedFile('not_docx');
  const folder = posix.dirname(path);
  const rels = relationships(await parts.text(`${folder}/_rels/${posix.basename(path)}.rels`));
  const inFolder = (kind) =>
    rels.filter(({ type }) => type.endsWith(kind)).map(({ target }) => posix.join(folder, target));
  const links = new Map(rels.filter(({ type }) => type.endsWith('/hyperlink')).map(({ id, target }) => [id, target]));
  const read = async (name) => (parts.has(name) ? bodyText(await parts.text(name), links, limits) : { text: '', hidden: 0 });
  const chunks = [];
  for (const name of [...inFolder('/header'), path, ...inFolder('/footer')]) chunks.push(await read(name));
  return {
    text: chunks.map(({ text }) => text).filter(Boolean).join('\n\n'),
    hiddenChars: chunks.reduce((sum, { hidden }) => sum + hidden, 0),
  };
}

async function openParts(buffer, limits) {
  const zip = await yauzl.fromBufferPromise(buffer, { lazyEntries: true }).catch(() => {
    throw new RejectedFile('not_zip');
  });
  if (zip.entryCount > limits.entries) throw new RejectedFile('too_many_entries');
  const entries = new Map();
  try {
    for await (const entry of zip.eachEntry()) entries.set(entry.fileName, entry);
  } catch {
    throw new RejectedFile('broken_zip');
  }
  let total = 0;
  return {
    has: (name) => entries.has(name),
    async text(name) {
      const entry = entries.get(name);
      if (!entry) return '';
      const chunks = [];
      let size = 0;
      // Se cuentan los bytes que salen de verdad: el tamaño declarado lo escribe quien armó el archivo.
      const stream = await zip.openReadStreamPromise(entry);
      try {
        for await (const chunk of stream) {
          size += chunk.length;
          total += chunk.length;
          if (size > limits.entryBytes || total > limits.totalBytes) throw new RejectedFile('too_big_unzipped');
          chunks.push(chunk);
        }
      } catch (error) {
        throw error instanceof RejectedFile ? error : new RejectedFile('broken_zip');
      }
      return Buffer.concat(chunks).toString('utf8');
    },
  };
}

function parse(xml, limits, { open = () => {}, close = () => {}, text = () => {} }) {
  const parser = new SaxesParser({ xmlns: false });
  let depth = 0;
  parser.on('doctype', () => {
    throw new RejectedFile('doctype');
  });
  parser.on('error', () => {
    throw new RejectedFile('broken_xml');
  });
  parser.on('opentag', (tag) => {
    if (++depth > limits.depth) throw new RejectedFile('too_deep');
    open(tag.name, tag.attributes);
  });
  parser.on('closetag', (tag) => {
    depth--;
    close(tag.name);
  });
  parser.on('text', text);
  parser.write(xml).close();
}

function relationships(xml) {
  const found = [];
  if (xml)
    parse(xml, DOCX_LIMITS, {
      open: (name, { Id, Type, Target, TargetMode }) =>
        name === 'Relationship' && found.push({ id: Id, type: Type ?? '', target: Target ?? '', external: TargetMode }),
    });
  return found;
}

function bodyText(xml, links, limits) {
  let out = '';
  let hidden = 0;
  let inText = false;
  let skipped = 0;
  let run = null;
  const open = [];
  parse(xml, limits, {
    open(name, attributes) {
      // Word repite cada cuadro de texto en `mc:Fallback` para versiones viejas.
      if (name === 'mc:Fallback' || name === 'w:del') skipped++;
      else if (name === 'w:r') run = { hidden: false };
      else if (name === 'w:vanish' && run) run.hidden = !['0', 'false'].includes(attributes['w:val']);
      else if (name === 'w:t') inText = true;
      else if (name === 'w:tab' && run && !skipped) out += '\t';
      else if (name === 'w:br' && !skipped) out += '\n';
      else if (name === 'w:txbxContent' && !skipped) out += '\n';
      else if (name === 'w:hyperlink') open.push(links.get(attributes['r:id']));
    },
    close(name) {
      if (name === 'mc:Fallback' || name === 'w:del') skipped--;
      else if (name === 'w:r') run = null;
      else if (name === 'w:t') inText = false;
      else if (name === 'w:p' && !skipped) out += '\n';
      else if (name === 'w:hyperlink') {
        const url = open.pop();
        if (url && !skipped) out += ` (${url})`;
      }
    },
    text(value) {
      if (!inText || skipped) return;
      if (run?.hidden) hidden += value.length;
      else out += value;
    },
  });
  return { text: out.replace(/\n{3,}/g, '\n\n').trim(), hidden };
}
