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
    let ids = 1000;
    const id = () => uuid(ids++);
    const list = <Item>(length: number, item: () => Item) => Array.from({ length }, item);
    const dates = () => ({ start: '2020-03', end: random() < 0.5 ? '2021' : null, current: false });
    const bullets = (count: number) => list(count, () => ({ id: id(), text: phrase(between(1, 45)) }));
    // Uno de cada diez es más alto que una página: ahí sí se parte.
    const experience = list(random() < 0.3 ? 0 : between(1, 14), () => ({
      id: id(),
      role: phrase(between(1, 4)),
      company: phrase(between(1, 10)),
      ...(random() < 0.6 && { location: phrase(2) }),
      dates: dates(),
      bullets: bullets(random() < 0.1 ? between(30, 60) : between(0, 8)),
    }));
    const education = list(between(0, 4), () => ({
      id: id(),
      degree: phrase(between(1, 5)),
      institution: phrase(between(1, 10)),
      ...(random() < 0.6 && { area: phrase(between(1, 10)) }),
      dates: dates(),
      bullets: bullets(between(0, 3)),
    }));
    const projects = list(between(0, 5), () => ({
      id: id(),
      name: phrase(between(1, 4)),
      ...(random() < 0.6 && { url: `https://example.com/${word()}` }),
      ...(random() < 0.7 && { dates: dates() }),
      technologies: list(between(0, 25), word),
      bullets: bullets(between(0, 4)),
    }));
    // Un grupo largo es un párrafo que se parte entre páginas.
    const skills = list(between(0, 6), () => ({
      id: id(),
      name: random() < 0.8 ? phrase(between(1, 2)) : '',
      skills: list(random() < 0.3 ? between(40, 120) : between(1, 12), () => ({
        id: id(),
        name: phrase(between(1, 3)),
      })),
    }));
    const languages = list(random() < 0.1 ? between(20, 60) : between(0, 4), () => ({
      id: id(),
      language: word(),
      level: phrase(between(1, 3)),
    }));
    const certifications = list(between(0, 8), () => ({
      id: id(),
      name: phrase(between(1, 10)),
      ...(random() < 0.7 && { issuer: phrase(between(1, 4)) }),
      ...(random() < 0.7 && { date: '2024-06' }),
      ...(random() < 0.5 && { url: `https://example.com/${word()}` }),
    }));
    // Uno de cada tres títulos ocupa varios renglones.
    const customSections = list(between(0, 4), () => ({
      id: id(),
      title: phrase(random() < 0.3 ? between(12, 18) : between(1, 3)).slice(0, 200),
      items: list(between(1, 4), () => ({
        id: id(),
        title: phrase(between(1, 8)),
        ...(random() < 0.6 && { subtitle: phrase(between(1, 6)) }),
        ...(random() < 0.7 && { dates: dates() }),
        bullets: bullets(between(0, 4)),
      })),
    }));
    return {
      experience,
      education,
      projects,
      skills,
      languages,
      certifications,
      customSections,
      contact: { fullName: 'Ana Ejemplo', headline: `Backend ${word()}`, email: 'ana@example.com', links },
      summary: { id: uuid(0), text },
    };
  });
}
