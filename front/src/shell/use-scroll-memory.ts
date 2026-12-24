'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const TAKES_OVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

/**
 * Con «Atrás» y «Adelante», `scroller` vuelve a donde estaba en esa página. El navegador lo hace solo con la ventana, y
 * este recuadro sigue montado al cambiar de página: quedaría donde lo dejó la anterior.
 */
export function useScrollMemory(scroller: RefObject<HTMLElement | null>) {
  const pathname = usePathname();
  /** Por entrada del historial. */
  const offsets = useRef(new Map<string, number>());
  /** A dónde falta volver, hasta que la página tenga el alto para llegar. */
  const target = useRef<number>(undefined);

  const restore = useCallback(() => {
    if (target.current === undefined) return;
    const element = scroller.current!;
    element.scrollTo({ top: target.current, behavior: 'instant' });
    if (Math.abs(element.scrollTop - target.current) <= 1) target.current = undefined;
  }, [scroller]);

  useEffect(() => {
    const navigation = 'navigation' in window ? window.navigation : undefined;
    if (!navigation) return;
    const element = scroller.current!;
    const keyOf = () => navigation.currentEntry?.key ?? '';

    const onEntry = ({ navigationType, from }: NavigationCurrentEntryChangeEvent) => {
      if (navigationType === 'push') target.current = undefined;
      const changesPage = new URL(from.url ?? '', window.location.href).pathname !== window.location.pathname;
      if (navigationType === 'traverse' && changesPage) target.current = offsets.current.get(keyOf()) ?? 0;
    };
    const onScroll = () => {
      // Hasta volver, lo que se mueve es la página que se va o una que todavía carga.
      if (target.current === undefined) offsets.current.set(keyOf(), element.scrollTop);
    };
    const takeOver = () => {
      target.current = undefined;
    };
    const growth = new ResizeObserver(restore);

    navigation.addEventListener('currententrychange', onEntry);
    element.addEventListener('scroll', onScroll);
    for (const type of TAKES_OVER) element.addEventListener(type, takeOver, { passive: true });
    for (const child of element.children) growth.observe(child);
    return () => {
      navigation.removeEventListener('currententrychange', onEntry);
      element.removeEventListener('scroll', onScroll);
      for (const type of TAKES_OVER) element.removeEventListener(type, takeOver);
      growth.disconnect();
    };
  }, [scroller, restore]);

  // La página que vuelve ya está en el DOM, y todavía no se pintó.
  useLayoutEffect(restore, [pathname, restore]);
}
