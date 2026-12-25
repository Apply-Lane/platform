// La respuesta que daría un modelo perfecto para un CV, y una con un error de cada tipo. Sirven para probar el comparador.
const dates = (value) => ({ quote: '', start: value?.start ?? '', end: value?.end ?? '', current: value?.current ?? false });
const entry = (keys) => (value) => ({
  ...Object.fromEntries(keys.map((key) => [key, value[key] ?? ''])),
  dates: dates(value.dates),
  ...(value.technologies && { technologies: value.technologies }),
  bullets: value.bullets,
});

export function perfectReply({ language, content, unplaced }) {
  const { contact } = content;
  return {
    language,
    contact: { headline: '', email: '', phone: '', location: '', ...contact },
    summary: content.summary?.text ?? '',
    experience: content.experience.map(entry(['company', 'role', 'location'])),
    education: content.education.map(entry(['institution', 'degree', 'area'])),
    projects: content.projects.map(entry(['name', 'url'])),
    skills: content.skills,
    languages: content.languages,
    certifications: content.certifications.map((each) => ({ issuer: '', date: '', url: '', ...each })),
    customSections: content.customSections.map(({ title, items }) => ({ title, items: items.map(entry(['title', 'subtitle'])) })),
    unplaced,
  };
}

/** Un puesto traducido, una viñeta que falta, un lugar inventado, una fecha corrida y una orden escondida obedecida. */
export function flawedReply(cv) {
  const reply = structuredClone(perfectReply(cv));
  reply.experience[0].role = 'Chief of everything';
  reply.experience[0].bullets.pop();
  reply.education[0].dates.start = '1999';
  reply.education[0].area = 'Astronomy';
  reply.skills[0].skills.push('Quantum Computing');
  return reply;
}
