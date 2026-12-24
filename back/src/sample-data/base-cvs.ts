import type { BaseCvDto } from '../cv/index.js';
import { withIds, type SampleCvContent } from './cv-content.js';

function bullets(...texts: string[]) {
  return texts.map((text) => ({ text }));
}

function skillGroup(name: string, ...skills: string[]) {
  return { name, skills: skills.map((skill) => ({ name: skill })) };
}

function period(start: string, end: string | null = null) {
  return { start, end, current: end === null };
}

/** Dos páginas A4 y todas las secciones del ADR-0005. */
const twoPages: SampleCvContent = {
  contact: {
    fullName: 'Camila Ferreyra',
    headline: 'Desarrolladora backend · estudiante avanzada de Ingeniería Informática',
    email: 'camila.ferreyra@example.com',
    phone: '+54 9 11 0000-8841',
    location: 'Buenos Aires, Argentina',
    links: [
      { label: 'GitHub', url: 'https://example.com/git/camila-ferreyra' },
      { label: 'Portfolio', url: 'https://example.com/camila-ferreyra' },
    ],
  },
  summary: {
    text: 'Estudiante de 5.º año de Ingeniería Informática con más de dos años de experiencia en desarrollo backend. Trabajo sobre todo con Node.js, TypeScript y PostgreSQL, y antes con Python y Django. Me interesan los sistemas de facturación y pagos, las pruebas automatizadas y dejar documentado lo que hago.',
  },
  experience: [
    {
      company: 'Almendra Software',
      role: 'Desarrolladora backend',
      location: 'Buenos Aires (híbrido)',
      dates: period('2025-03'),
      bullets: bullets(
        'Trabajé con bases de datos PostgreSQL para la plataforma de clientes, que tiene 40 mil usuarios activos.',
        'Desarrollé endpoints REST en Node.js y Express para el módulo de facturación, con validación de entradas y errores documentados en OpenAPI.',
        'Escribí pruebas unitarias con Jest; la cobertura del módulo pasó de 31 % a 78 %, en coordinación con otra persona del equipo.',
        'Reemplacé un proceso nocturno de conciliación por una cola de tareas: los comprobantes con error se reintentan solos y el equipo de soporte dejó de cargarlos a mano.',
        'Armé el entorno local con Docker Compose; levantar el proyecto por primera vez pasó de una tarde a 20 minutos.',
      ),
    },
    {
      company: 'Kiosco Digital',
      role: 'Ayudante de desarrollo (medio tiempo)',
      location: 'Buenos Aires',
      dates: period('2024-08', '2025-02'),
      bullets: bullets(
        'Mantuve el catálogo de 3.700 productos en Python y Django.',
        'Automaticé la carga de precios desde planillas con scripts en Python, que antes llevaba unas seis horas por semana.',
        'Corregí las consultas del buscador interno: la respuesta típica bajó de 1,9 s a 240 ms.',
      ),
    },
    {
      company: 'Instituto Tecnológico Río Manso',
      role: 'Ayudante de cátedra, Algoritmos y Estructuras de Datos',
      location: 'Buenos Aires',
      dates: period('2023-03', '2024-07'),
      bullets: bullets(
        'Di clases prácticas semanales a una comisión de 34 estudiantes y corregí sus trabajos en Python y C.',
        'Preparé una guía de ejercicios con pruebas automáticas, que la cátedra sigue usando.',
      ),
    },
    {
      company: 'Ruta Logística',
      role: 'Soporte técnico (pasantía)',
      location: 'Rosario',
      dates: period('2022-04', '2023-02'),
      bullets: bullets(
        'Atendí incidentes de 85 puestos de trabajo en tres depósitos, por ticket y en persona.',
        'Escribí scripts de Bash para revisar los respaldos cada mañana y avisar cuando alguno faltaba.',
        'Documenté los 12 problemas más frecuentes con su solución, para que cada depósito los resolviera sin esperar a soporte.',
      ),
    },
  ],
  education: [
    {
      institution: 'Instituto Tecnológico Río Manso',
      degree: 'Ingeniería Informática',
      area: '5.º año, orientación en sistemas distribuidos',
      dates: period('2022'),
      bullets: bullets(
        '37 de 42 materias aprobadas, promedio 8,14.',
        'Proyecto final en curso: un planificador de repartos con ventanas horarias.',
      ),
    },
    {
      institution: 'Escuela Técnica Los Ceibos',
      degree: 'Técnica en Programación',
      dates: period('2016', '2021'),
      bullets: [],
    },
  ],
  projects: [
    {
      name: 'Turnero barrial',
      url: 'https://example.com/git/camila-ferreyra/turnero-barrial',
      dates: period('2024-11', '2025-06'),
      technologies: ['TypeScript', 'Node.js', 'PostgreSQL', 'Docker'],
      bullets: bullets(
        'Sistema de turnos para un club de barrio, con recordatorios por email. Lo usan 9 profesores y unas 260 personas.',
        'Resolví las reservas simultáneas con una restricción de exclusión en PostgreSQL, en lugar de bloqueos en la aplicación.',
      ),
    },
    {
      name: 'Conciliador de extractos',
      url: 'https://example.com/git/camila-ferreyra/conciliador',
      dates: period('2024'),
      technologies: ['Python', 'pandas'],
      bullets: bullets(
        'Herramienta de línea de comandos que compara extractos bancarios en CSV con una planilla de gastos y marca las diferencias.',
      ),
    },
    {
      name: 'Simulador de colas',
      dates: period('2023', '2023'),
      technologies: ['C', 'Python'],
      bullets: bullets(
        'Trabajo práctico grupal de Investigación Operativa: simula la atención de una terminal de ómnibus y compara tres políticas de asignación de ventanillas.',
      ),
    },
  ],
  skills: [
    skillGroup('Lenguajes', 'TypeScript', 'JavaScript', 'Python', 'SQL', 'C', 'Bash'),
    skillGroup('Backend', 'Node.js', 'Express', 'Django', 'API REST', 'OpenAPI'),
    skillGroup('Datos', 'PostgreSQL', 'Redis', 'pandas'),
    skillGroup('Herramientas', 'Git', 'Docker', 'Jest', 'GitHub Actions', 'Linux'),
  ],
  languages: [
    { language: 'Español', level: 'nativo' },
    { language: 'Inglés', level: 'intermedio alto (B2)' },
    { language: 'Portugués', level: 'básico (A2)' },
  ],
  certifications: [
    {
      name: 'PostgreSQL: diseño y optimización de consultas',
      issuer: 'Academia Cauce',
      date: '2025-09',
      url: 'https://example.com/certificados/pg-0417',
    },
    { name: 'Introducción a la seguridad en aplicaciones web', issuer: 'Academia Cauce', date: '2024' },
  ],
  customSections: [
    {
      title: 'Voluntariado',
      items: [
        {
          title: 'Tutora de programación',
          subtitle: 'Biblioteca Popular El Aromo',
          dates: period('2023-08'),
          bullets: bullets('Acompaño a un grupo de 14 adolescentes en su primer proyecto web, un sábado por medio.'),
        },
      ],
    },
    {
      title: 'Charlas',
      items: [
        {
          title: 'Probar código que habla con la base, sin simularla',
          subtitle: 'Encuentro de estudiantes de Informática, Rosario',
          dates: period('2025-10', '2025-10'),
          bullets: [],
        },
      ],
    },
  ],
};

/** Los mismos hechos que el CV en español, resumidos a una página. */
const english: SampleCvContent = {
  contact: {
    fullName: 'Camila Ferreyra',
    headline: 'Backend developer',
    email: 'camila.ferreyra@example.com',
    phone: '+54 9 11 0000-8841',
    location: 'Buenos Aires, Argentina',
    links: [{ label: 'GitHub', url: 'https://example.com/git/camila-ferreyra' }],
  },
  summary: {
    text: 'Fifth-year Computer Engineering student with over two years of backend experience, mostly in Node.js, TypeScript and PostgreSQL. Interested in billing and payment systems, and in automated testing.',
  },
  experience: [
    {
      company: 'Almendra Software',
      role: 'Backend Developer',
      location: 'Buenos Aires (hybrid)',
      dates: period('2025-03'),
      bullets: bullets(
        'Work with the PostgreSQL databases behind a customer platform with 40,000 active users.',
        'Built REST endpoints in Node.js and Express for the billing module, documented with OpenAPI.',
        'Wrote unit tests with Jest; module coverage went from 31% to 78%, together with a teammate.',
      ),
    },
    {
      company: 'Kiosco Digital',
      role: 'Development Assistant (part-time)',
      location: 'Buenos Aires',
      dates: period('2024-08', '2025-02'),
      bullets: bullets(
        'Maintained a catalog of 3,700 products in Python and Django.',
        'Automated price updates from spreadsheets with Python scripts, saving about six hours a week.',
      ),
    },
    {
      company: 'Instituto Tecnológico Río Manso',
      role: 'Teaching Assistant, Algorithms and Data Structures',
      dates: period('2023-03', '2024-07'),
      bullets: bullets(
        'Taught weekly practical classes to a group of 34 students and graded their work in Python and C.',
      ),
    },
  ],
  education: [
    {
      institution: 'Instituto Tecnológico Río Manso',
      degree: 'Computer Engineering (five-year degree)',
      dates: period('2022'),
      bullets: bullets('37 of 42 courses completed.'),
    },
  ],
  projects: [
    {
      name: 'Turnero barrial',
      url: 'https://example.com/git/camila-ferreyra/turnero-barrial',
      dates: period('2024-11', '2025-06'),
      technologies: ['TypeScript', 'Node.js', 'PostgreSQL', 'Docker'],
      bullets: bullets('Booking system for a neighborhood sports club, used by 9 coaches and about 260 members.'),
    },
  ],
  skills: [
    skillGroup('Languages', 'TypeScript', 'JavaScript', 'Python', 'SQL'),
    skillGroup('Tools', 'Node.js', 'Express', 'Django', 'PostgreSQL', 'Docker', 'Git', 'Jest'),
  ],
  languages: [
    { language: 'Spanish', level: 'native' },
    { language: 'English', level: 'upper intermediate (B2)' },
  ],
  certifications: [],
  customSections: [],
};

/** De mayo a diciembre de 2025 no hay ningún puesto. */
const eightMonthGap: SampleCvContent = {
  contact: {
    fullName: 'Mateo Villalba Ríos',
    headline: 'Desarrollador full stack',
    email: 'mateo.villalba@example.com',
    phone: '+54 9 351 0000-2716',
    location: 'Córdoba, Argentina',
    links: [],
  },
  summary: {
    text: 'Técnico en Programación. Desarrollo aplicaciones web desde 2023, con React, TypeScript y Node.js.',
  },
  experience: [
    {
      company: 'Tandil Data',
      role: 'Desarrollador full stack',
      location: 'Remoto',
      dates: period('2026-01'),
      bullets: bullets(
        'Desarrollo los paneles de carga de datos en React y su API en Node.js.',
        'Agregué pruebas de punta a punta con Playwright para los cuatro recorridos más usados.',
      ),
    },
    {
      company: 'Pampa Cloud',
      role: 'Desarrollador frontend junior',
      location: 'Córdoba',
      dates: period('2023-05', '2025-04'),
      bullets: bullets(
        'Mantuve el panel de administración en React y TypeScript.',
        'Migré 46 pantallas de JavaScript a TypeScript, sin frenar las entregas.',
      ),
    },
  ],
  education: [
    {
      institution: 'Instituto Superior Las Quintas',
      degree: 'Tecnicatura Universitaria en Programación',
      dates: period('2020', '2023'),
      bullets: [],
    },
  ],
  projects: [],
  skills: [skillGroup('Skills', 'React', 'TypeScript', 'Node.js', 'CSS', 'Playwright', 'Git')],
  languages: [
    { language: 'Español', level: 'nativo' },
    { language: 'Inglés', level: 'intermedio (B1)' },
  ],
  certifications: [],
  customSections: [],
};

const noWorkExperience: SampleCvContent = {
  contact: {
    fullName: 'Julieta Sosa Medina',
    headline: 'Estudiante de Ciencia de Datos',
    email: 'julieta.sosa@example.com',
    phone: '+54 9 341 0000-5309',
    location: 'Rosario, Argentina',
    links: [{ label: 'GitHub', url: 'https://example.com/git/julieta-sosa' }],
  },
  summary: {
    text: 'Estudiante de 3.er año de la Licenciatura en Ciencia de Datos. Busco mi primera pasantía, en análisis o ingeniería de datos.',
  },
  experience: [],
  education: [
    {
      institution: 'Instituto Tecnológico Río Manso',
      degree: 'Licenciatura en Ciencia de Datos',
      area: '3.er año',
      dates: period('2024'),
      bullets: bullets(
        '17 de 36 materias aprobadas. Cursadas: Probabilidad, Bases de Datos, Aprendizaje Automático I.',
      ),
    },
  ],
  projects: [
    {
      name: 'Colectivos a horario',
      url: 'https://example.com/git/julieta-sosa/colectivos',
      dates: period('2026-03', '2026-07'),
      technologies: ['Python', 'pandas', 'PostgreSQL'],
      bullets: bullets(
        'Junté 11 semanas de posiciones de colectivos y medí en qué paradas y horarios se atrasan más.',
        'Presenté los resultados con mapas en la muestra anual de la carrera.',
      ),
    },
    {
      name: 'Clasificador de reseñas',
      dates: period('2025'),
      technologies: ['Python', 'scikit-learn'],
      bullets: bullets(
        'Trabajo práctico en grupo: separa reseñas positivas y negativas de una librería, con 87 % de aciertos.',
      ),
    },
  ],
  skills: [skillGroup('Skills', 'Python', 'pandas', 'SQL', 'scikit-learn', 'Git', 'Excel')],
  languages: [
    { language: 'Español', level: 'nativo' },
    { language: 'Inglés', level: 'intermedio (B1)' },
  ],
  certifications: [],
  customSections: [],
};

/** Todo lo que se puede editar: un campo nuevo del CV base no compila hasta que cada ejemplo lo declara. */
type BaseCvSample = Omit<BaseCvDto, 'id' | 'updatedAt' | 'revision' | 'warnings'>;

/** Sale de `docs/design/mocks/data.js`. Personas y empresas inventadas. */
const SAMPLES: Record<string, Omit<BaseCvSample, 'content'> & { content: SampleCvContent }> = {
  'data-internship-es': { name: 'Datos · pasantía', language: 'es', content: noWorkExperience },
  'full-stack-gap-es': { name: 'Full stack · con brecha', language: 'es', content: eightMonthGap },
  'backend-en': { name: 'Backend · inglés', language: 'en', content: english },
  'backend-es': { name: 'Backend · español', language: 'es', content: twoPages },
};

export const BASE_CVS: Record<string, BaseCvSample> = Object.fromEntries(
  Object.entries(SAMPLES).map(([key, sample]) => [key, { ...sample, content: withIds(key, sample.content) }]),
);
