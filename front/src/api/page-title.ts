import type { Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';

/** El título de una página que muestra algo del back. Si el back no responde, dice al menos la sección. */
export async function pageTitle(section: string, name: () => Promise<string>): Promise<Metadata> {
  try {
    return { title: `${await name()} · ${section} · Apply Lane` };
  } catch (error) {
    // `notFound()` llega como un error de Next.
    unstable_rethrow(error);
    return { title: `${section} · Apply Lane` };
  }
}
