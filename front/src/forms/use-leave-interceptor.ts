'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';

/**
 * Frena los links y «Atrás» y «Adelante» mientras `blocked` sea cierto, y llama a `onLeave` con la función que sale.
 * No ve las redirecciones de una acción, ni frena cerrar o recargar: eso es `beforeunload`.
 */
export function useLeaveInterceptor(blocked: () => boolean, onLeave: (leave: () => void) => void) {
  const router = useRouter();

  const onClick = useEffectEvent((event: MouseEvent) => {
    const url = navigationUrl(event);
    if (!url || !blocked()) return;
    event.preventDefault();
    event.stopPropagation();
    onLeave(() => router.push(url));
  });

  const onNavigate = useEffectEvent((event: NavigateEvent) => {
    if (event.navigationType !== 'traverse' || !event.cancelable || !blocked()) return;
    const { key } = event.destination;
    event.preventDefault();
    onLeave(() => window.navigation.traverseTo(key));
  });

  useEffect(() => {
    const navigation = 'navigation' in window ? window.navigation : undefined;
    const handleClick = (event: MouseEvent) => onClick(event);
    const handleNavigate = (event: NavigateEvent) => onNavigate(event);
    // En la captura, para llegar antes que el <Link> de cualquier parte de la app.
    window.addEventListener('click', handleClick, { capture: true });
    navigation?.addEventListener('navigate', handleNavigate);
    return () => {
      window.removeEventListener('click', handleClick, { capture: true });
      navigation?.removeEventListener('navigate', handleNavigate);
    };
  }, []);
}

/** A dónde va un clic, si es un link que cambia de pantalla en esta misma pestaña. */
function navigationUrl(event: MouseEvent): string | undefined {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
  const anchor = event.target instanceof Element ? event.target.closest('a') : null;
  if (!anchor?.href || anchor.target || anchor.hasAttribute('download')) return undefined;
  const { origin, pathname, search, hash } = new URL(anchor.href);
  if (origin !== window.location.origin || pathname === window.location.pathname) return undefined;
  return `${pathname}${search}${hash}`;
}
