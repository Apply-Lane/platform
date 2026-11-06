import type { IconName } from './icons';

/**
 * Las seis secciones de la app. Es la única lista: de acá salen la navegación,
 * la acción primaria de la topbar y el encabezado y estado vacío de cada página.
 */
export interface Section {
  href: string;
  label: string;
  icon: IconName;
  /** La única acción primaria de la vista (§12). La habilita el ticket de su sección. */
  primaryAction: string;
  description: string;
  empty: { title: string; text: string };
}

export const sections = [
  {
    href: '/',
    label: 'Inicio',
    icon: 'house',
    primaryAction: 'Nuevo CV base',
    description: 'Tus CVs, ofertas y postulaciones en un solo lugar.',
    empty: {
      title: 'Empezá por tu CV base',
      text: 'De tu CV genérico salen las versiones para cada oferta. Cargalo una vez y adaptalo cuantas veces quieras.',
    },
  },
  {
    href: '/cvs-base',
    label: 'CVs base',
    icon: 'file',
    primaryAction: 'Nuevo CV base',
    description: 'Todo empieza acá: cargá tu CV genérico y de él salen las versiones para cada oferta.',
    empty: {
      title: 'Todavía no hay CVs base',
      text: 'Cargá uno desde el editor o importá tu PDF o DOCX. Después configurás el LLM en Cuenta; sin eso igual podés editar y exportar.',
    },
  },
  {
    href: '/ofertas',
    label: 'Ofertas',
    icon: 'briefcase',
    primaryAction: 'Nueva oferta',
    description: 'Pegá una oferta y el análisis la compara con tu CV base.',
    empty: {
      title: 'Todavía no hay ofertas',
      text: 'Pegá el texto de una oferta. El análisis te dice qué requisitos cubre tu CV y te propone cambios, uno por uno.',
    },
  },
  {
    href: '/postulaciones',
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
    href: '/versiones',
    label: 'Versiones',
    icon: 'clock',
    primaryAction: 'Nueva oferta',
    description: 'Las versiones de tus CVs base, cada una adaptada a una oferta.',
    empty: {
      title: 'Todavía no hay versiones',
      text: 'Cada versión sale de un CV base adaptado a una oferta. Cargá una oferta para crear la primera.',
    },
  },
  {
    href: '/cuenta',
    label: 'Cuenta',
    icon: 'gear',
    primaryAction: 'Configurar LLM',
    description: 'Tu cuenta local, el proveedor de LLM y tus datos.',
    empty: {
      title: 'El LLM no está configurado',
      text: 'Elegí Claude, OpenAI u Ollama y cargá tu clave. Sin LLM igual podés editar y exportar tus CVs.',
    },
  },
] as const satisfies readonly Section[];

/** La sección de una ruta: la de su primer segmento (`/cvs-base/123` → CVs base). */
export function sectionForPath(pathname: string): Section {
  const segment = pathname.split('/')[1] ?? '';
  return sections.find((s) => s.href === `/${segment}`) ?? sections[0];
}
