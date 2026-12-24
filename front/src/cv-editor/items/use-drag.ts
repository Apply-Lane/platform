'use client';

import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { scrollerOf } from './scroller';
import { itemsOf, SLIDE } from './slide';

/** Cuánto hay que pasar sobre el vecino para tomar su lugar, aunque sea muy alto. */
const OVERLAP = 48;
/** Con el puntero a esta distancia del borde, la página se desplaza. */
const EDGE = 48;
const SCROLL_SPEED = 12;

/**
 * Arrastrar para reordenar, con mouse o con el dedo. Mientras se arrastra solo se mueven los elementos en pantalla:
 * `onDrop` se llama una vez, al soltar, también si queda en el mismo lugar o si se cancela con Escape.
 */
export function useDrag(list: RefObject<HTMLElement | null>, onDrop: (from: number, to: number) => void) {
  const cancel = useRef<() => void>(undefined);
  useEffect(() => () => cancel.current?.(), []);

  return function startDrag(event: PointerEvent<HTMLElement>, from: number) {
    if (event.button !== 0 || !list.current || cancel.current) return;
    const items = itemsOf(list.current);
    const dragged = items[from]!;
    const { pointerId, clientY: startY } = event;
    const scroller = scrollerOf(list.current);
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
      if (pointer < visible.top + EDGE) scroller.scrollBy(-SCROLL_SPEED);
      else if (pointer > visible.bottom - EDGE) scroller.scrollBy(SCROLL_SPEED);

      const offset = Math.min(last, Math.max(first, pointer - startY + scroller.offset() - startScroll));
      to = destination(boxes, from, offset);
      items.forEach((item, index) => {
        if (index === from) return;
        const passed =
          Math.sign(index - from) === Math.sign(to - from) && Math.abs(index - from) <= Math.abs(to - from);
        item.style.transition = SLIDE;
        item.style.transform = passed ? `translateY(${Math.sign(from - to) * (height + gap)}px)` : '';
      });
      dragged.style.transition = 'none';
      dragged.style.transform = `translateY(${offset}px)`;
      frame = requestAnimationFrame(follow);
    }

    function finish(target: number) {
      cancelAnimationFrame(frame);
      listeners.abort();
      cancel.current = undefined;
      delete dragged.dataset.dragging;
      onDrop(from, target);
    }

    event.currentTarget.setPointerCapture(pointerId);
    dragged.dataset.dragging = '';
    cancel.current = () => finish(from);
    const listen = <Type extends keyof WindowEventMap>(type: Type, listener: (event: WindowEventMap[Type]) => void) =>
      window.addEventListener(type, listener, { signal: listeners.signal, capture: true });
    listen('pointermove', (move) => {
      if (move.pointerId === pointerId) pointer = move.clientY;
    });
    listen('pointerup', (up) => {
      if (up.pointerId === pointerId) finish(to);
    });
    listen('pointercancel', (cancelled) => {
      if (cancelled.pointerId === pointerId) finish(from);
    });
    listen('keydown', (key) => {
      if (key.key === 'Escape') finish(from);
    });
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
