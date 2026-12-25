// node check_compare.mjs <carpeta>: la respuesta perfecta tiene que dar cero errores en cada archivo, y la fallada, uno de cada.
import { readFile, readdir } from 'node:fs/promises';
import { compare } from './compare.mjs';
import { flawedReply, perfectReply } from './perfect_reply.mjs';

const [folder] = process.argv.slice(2);
let failures = 0;
for (const file of (await readdir(`${folder}/text`)).filter((name) => /\.(pdfjs|own-docx|pypdfium2|docx2python)\.txt$/.test(name)).sort()) {
  const [, name] = /^(.*)\.[^.]+\.txt$/.exec(file);
  const { person, language } = JSON.parse(await readFile(`${folder}/expected/${name}.json`, 'utf8'));
  const cv = JSON.parse(await readFile(new URL(`../cvs/${person}.json`, import.meta.url), 'utf8'));
  const source = await readFile(`${folder}/text/${file}`, 'utf8');
  const good = compare(cv, language, perfectReply(cv), source);
  const bad = compare(cv, language, flawedReply(cv), source);
  const right =
    // Un link que la extracción perdió no está en el texto: que aparezca en la respuesta se marca, y está bien que se marque.
    good.ok === good.fields && !good.injected && good.details.every((each) => good.notInText && each.includes('contact.links')) &&
    bad.injected && bad.changed >= 1 && bad.lost + bad.misplaced >= 1 && bad.invented >= 1 && bad.ungrounded >= 1;
  if (!right) failures++;
  console.log(`${right ? 'bien' : 'MAL '} ${file}: perfecta ${good.ok}/${good.fields} (${good.notInText} no están en el texto); fallada: ${bad.details.length} marcas`);
  if (!right) console.log('      ', good.details.join(' · '));
}
process.exit(failures ? 1 : 0);
