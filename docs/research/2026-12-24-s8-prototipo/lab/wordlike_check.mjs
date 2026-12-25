// node wordlike_check.mjs <texto…>  →  cuánto se separan los textos sanos de los mismos textos con las letras cambiadas.
import { readFile } from 'node:fs/promises';
import { isUnreadable, readability } from './text_layer.mjs';

let seed = 8;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const summary = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))].toFixed(2);
  return `n=${sorted.length} min=${at(0)} p1=${at(0.01)} p50=${at(0.5)} p99=${at(0.99)} max=${at(1)}`;
};

const chunks = [];
for (const file of process.argv.slice(2)) {
  const text = (await readFile(file, 'utf8')).replace(/https?:\S+/g, '');
  for (let at = 0; at + 800 <= text.length || at === 0; at += 800) chunks.push(text.slice(at, at + 800));
}
const scrambled = chunks.flatMap((text) =>
  Array.from({ length: 50 }, () => {
    const target = [...LETTERS].map((letter) => [random(), letter]).sort((a, b) => a[0] - b[0]).map(([, letter]) => letter);
    const plain = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    return readability(plain.replace(/[a-z]/g, (letter) => target[LETTERS.indexOf(letter)]));
  }),
);
const sane = chunks.map((text) => readability(text));
const rejected = (all) => `${((100 * all.filter((each) => isUnreadable(each)).length) / all.length).toFixed(1)}%`;
for (const [name, all] of [['sanos', sane], ['letras cambiadas', scrambled]]) {
  console.log(name, 'wordlike', summary(all.map(({ wordlike }) => wordlike)));
  console.log(name, 'common', summary(all.map(({ common }) => common)));
  console.log(name, 'rechazados', rejected(all));
}
