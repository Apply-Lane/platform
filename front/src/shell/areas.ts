import type { IconName } from './icons';

export interface Area {
  href: string;
  label: string;
  icon: IconName;
  primaryAction: string;
  /** Sin ruta, la acción se muestra deshabilitada: la habilita el ticket de cada sección. */
  primaryActionHref?: string;
  description: string;
  empty: { title: string; text: string };
}

export const areas = [
  {
    href: '/',
    label: 'Inicio',
    icon: 'house',
    primaryAction: 'Nuevo CV base',
    primaryActionHref: '/base-cvs/new',
    description: 'Tus CVs, ofertas y postulaciones en un solo lugar.',
    empty: {
      title: 'Empezá por tu CV base',
      text: 'De tu CV genérico salen las versiones para cada oferta. Cargalo una vez y adaptalo cuantas veces quieras.',
    },
  },
  {
    href: '/base-cvs',
    label: 'CVs base',
    icon: 'file',
    primaryAction: 'Nuevo CV base',
    primaryActionHref: '/base-cvs/new',
    description: 'Todo empieza acá: cargá tu CV genérico y de él salen las versiones para cada oferta.',
    empty: {
      title: 'Todavía no hay CVs base',
      text: 'Creá el primero con un nombre y un idioma. Podés tener todos los que quieras.',
    },
  },
  {
    href: '/job-postings',
    label: 'Ofertas',
    icon: 'briefcase',
    primaryAction: 'Nueva oferta',
    primaryActionHref: '/job-postings/new',
    description: 'Pegá una oferta y el análisis la compara con tu CV base.',
    empty: {
      title: 'Todavía no hay ofertas',
      text: 'Pegá el texto de una oferta. El análisis te dice si tu CV se lee bien y revisa años de experiencia, brechas e idioma.',
    },
  },
  {
    href: '/applications',
    label: 'Postulaciones',
    icon: 'board',
    primaryAction: 'Registrar postulación',
    description: 'Seguí cada postulación desde que la enviás hasta la respuesta.',
    empty: {
      title: 'Todavía no hay postulaciones',
      text: 'Cuando te postules a una oferta, registrala acá con el CV que enviaste y anotá cómo avanza.',
    },
  },
  {
    href: '/cv-versions',
    label: 'Versiones',
    icon: 'clock',
    primaryAction: 'Nueva oferta',
    primaryActionHref: '/job-postings/new',
    description: 'Las versiones de tus CVs base, cada una adaptada a una oferta.',
    empty: {
      title: 'Todavía no hay versiones',
      text: 'Cada versión sale de un CV base adaptado a una oferta. Cargá una oferta para crear la primera.',
    },
  },
  {
    href: '/account',
    label: 'Cuenta',
    icon: 'gear',
    primaryAction: 'Configurar LLM',
    primaryActionHref: '/account/llm',
    description: 'Tu cuenta local y el proveedor de LLM.',
    empty: {
      title: 'El LLM no está configurado',
      text: 'Conectá tu cuenta de ChatGPT o cargá una API key de Claude, y elegí un modelo. Sin LLM, el resto de la app funciona igual.',
    },
  },
] as const satisfies readonly Area[];

export function areaForPath(pathname: string): Area {
  const segment = pathname.split('/')[1] ?? '';
  return areas.find((s) => s.href === `/${segment}`) ?? areas[0];
}
