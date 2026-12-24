'use client';

import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { scrollerOf } from './scroller';
import { clearSlide, itemsOf, SLIDE } from './slide';

/** Cuánto hay que pasar sobre el vecino para tomar su lugar, aunque sea muy alto. */
const OVERLAP = 48;
/** Con el puntero a esta distancia del borde, la página se desplaza. */
const EDGE = 48;
const SCROLL_SPEED = 12;

/**
 * Arrastrar para reordenar, con mouse o con el dedo. Mientras se arrastra solo se mueven los elementos en pantalla:
 * `onDrop` se llama una vez, al soltar, también si queda en el mismo lugar. Cualquier tecla cancela.
 */
export function useDrag(list: RefObject<HTMLElement | null>, onDrop: (from: number, to: number) => void) {
  const stopDrag = useRef<() => void>(undefined);
  useEffect(() => () => stopDrag.current?.(), []);

  return function startDrag(event: PointerEvent<HTMLElement>, from: number) {
    if (event.button !== 0 || !list.current || stopDrag.current) return;
    const items = itemsOf(list.current);
    const dragged = items[from]!;
    const { pointerId, clientY: startY } = event;
    const scroller = scrollerOf(list.current);
    // A mitad de una animación, los lugares medidos serían otros y al soltar iría a cualquiera.
    clearSlide(list.current);
    const startScroll = scroller.offset();
    const boxes = items.map((item) => item.getBoundingClientRect());
    const { top, bottom, height } = boxes[from]!;
    const gap = boxes.length > 1 ? boxes[1]!.top - boxes[0]!.bottom : 0;
    const first = boxes[0]!.top - top;
    const last = boxes.at(-1)!.bottom - bottom;
    const listeners = new AbortController();
    let pointer = startY;
    let to = from;
    let frame = 0;

    function follow() {
      const visible = scroller.visible();
      const scrolled = scroller.offset() - startScroll;
      const above = boxes[0]!.top - scrolled < visible.top;
      const below = boxes.at(-1)!.bottom - scrolled > visible.bottom;
      // Solo hacia donde se arrastra, porque la manija puede estar cerca del borde al agarrarla, y mientras quede lista.
      if (above && pointer < Math.min(startY, visible.top + EDGE)) scroller.scrollBy(-SCROLL_SPEED);
      else if (below && pointer > Math.max(startY, visible.bottom - EDGE)) scroller.scrollBy(SCROLL_SPEED);
      place();
      frame = requestAnimationFrame(follow);
    }

    function place() {
      const offset = Math.min(last, Math.max(first, pointer - startY + scroller.offset() - startScroll));
      to = destination(boxes, from, offset);
      items.forEach((item, index) => {
        if (index === from) return;
        const passed = to > from ? index > from && index <= to : index < from && index >= to;
        item.style.transition = SLIDE;
        item.style.transform = passed ? `translateY(${Math.sign(from - to) * (height + gap)}px)` : '';
      });
      dragged.style.transition = 'none';
      dragged.style.transform = `translateY(${offset}px)`;
    }

    function stop() {
      cancelAnimationFrame(frame);
      listeners.abort();
      stopDrag.current = undefined;
    }

    function finish(target: number) {
      stop();
      delete dragged.dataset.dragging;
      onDrop(from, target);
    }

    event.currentTarget.setPointerCapture(pointerId);
    dragged.dataset.dragging = '';
    stopDrag.current = stop;
    const listen = <Type extends keyof WindowEventMap>(type: Type, listener: (event: WindowEventMap[Type]) => void) =>
      window.addEventListener(type, listener, { signal: listeners.signal, capture: true });
    listen('pointermove', (move) => {
      if (move.pointerId === pointerId) pointer = move.clientY;
    });
    listen('pointerup', (up) => {
      if (up.pointerId !== pointerId) return;
      // Un movimiento rápido termina antes del próximo cuadro.
      pointer = up.clientY;
      place();
      finish(to);
    });
    listen('pointercancel', (cancelled) => {
      if (cancelled.pointerId === pointerId) finish(from);
    });
    listen('keydown', () => finish(from));
    follow();
  };
}

/** A qué lugar va el elemento `from` si se corre `offset` píxeles desde donde estaba. */
export function destination(boxes: { top: number; bottom: number }[], from: number, offset: number): number {
  const { top, bottom } = boxes[from]!;
  const overlap = (box: { top: number; bottom: number }) => Math.min(OVERLAP, (box.bottom - box.top) / 2);
  let to = from;
  while (to < boxes.length - 1 && bottom + offset > boxes[to + 1]!.top + overlap(boxes[to + 1]!)) to++;
  while (to > 0 && to <= from && top + offset < boxes[to - 1]!.bottom - overlap(boxes[to - 1]!)) to--;
  return to;
}
