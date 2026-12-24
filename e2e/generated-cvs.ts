const WORDS = (
  'servicios datos equipo pagos diseño API semi-senior confiables de y la con PostgreSQL mantenimiento ' +
  'observabilidad a en end-to-end colas ñandú'
).split(' ');

/** Aproximado, en el resumen. */
const CHARACTERS_PER_LINE = 105;

/** Mulberry32: la misma semilla da siempre los mismos CVs. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** CVs de largos y anchos variados. Casi todas las palabras son únicas, para reconocer dónde empieza cada página. */
export function generateCvs(count: number, seed: number) {
  const random = seededRandom(seed);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const uuid = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

  return Array.from({ length: count }, () => {
    let used = 0;
    const word = () => WORDS[between(0, WORDS.length - 1)]! + (random() < 0.7 ? `_${used++}` : '');
    const links = Array.from({ length: random() < 0.75 ? between(120, 420) : between(0, 8) }, (_, index) => ({
      id: uuid(index + 1),
      label: '',
      url: `https://example.com/${'p'.repeat(between(1, 30))}-${index}`,
    }));
    // Muchos de tres renglones: Chrome los corta sin cumplir `widows`.
    const paragraph = () => {
      const length = CHARACTERS_PER_LINE * (random() < 0.6 ? 2.5 : between(1, 6));
      let text = word();
      while (text.length < length) text += ` ${word()}`;
      return text;
    };
    const length = between(300, 1300);
    let text = paragraph();
    while (text.length < length) text += `\n${paragraph()}`;
    const phrase = (words: number) => Array.from({ length: words }, word).join(' ');
    const job = (index: number, bullets: number) => ({
      id: uuid(1000 * (index + 1)),
      role: phrase(between(1, 4)),
      company: phrase(between(1, 12)),
      ...(random() < 0.6 && { location: phrase(2) }),
      dates: { start: '2020-03', end: random() < 0.5 ? '2021' : null, current: false },
      bullets: Array.from({ length: bullets }, (_, bullet) => ({
        id: uuid(1000 * (index + 1) + bullet + 1),
        text: phrase(between(1, 45)),
      })),
    });
    // Uno de cada diez es más alto que una página: ahí sí se parte.
    const experience = Array.from({ length: random() < 0.3 ? 0 : between(1, 14) }, (_, index) =>
      job(index, random() < 0.1 ? between(30, 60) : between(0, 8)),
    );
    return {
      experience,
      contact: { fullName: 'Ana Ejemplo', headline: `Backend ${word()}`, email: 'ana@example.com', links },
      summary: { id: uuid(0), text },
    };
  });
}
