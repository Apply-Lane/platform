'use client';

import { useEffect, useRef, useState } from 'react';
import type { JobPostingExtraction } from '@/api/client';
import { failure, type ActionResult } from '@/api/result';

const EXTRACTION_URL = '/job-postings/extraction';

/** Los datos que completa el LLM, con el `name` de su campo. */
export const EXTRACTED_FIELDS = ['company', 'role', 'location', 'publishedOn'] as const;
export type ExtractedField = (typeof EXTRACTED_FIELDS)[number];

export type ExtractionOutcome =
  | { type: 'completed'; found: ExtractedField[]; missing: ExtractedField[] }
  | { type: 'failed'; message: string }
  | { type: 'nothing_to_fill' };

export interface Extraction {
  /** Campos que esperan al LLM. */
  filling: readonly ExtractedField[];
  /** Campos que completó el LLM y el usuario todavía no tocó. */
  completed: readonly ExtractedField[];
  /** El fragmento del que salió la fecha, si hay que revisarla. */
  estimatedFrom: string | null;
  outcome: ExtractionOutcome | null;
}

const IDLE: Extraction = { filling: [], completed: [], estimatedFrom: null, outcome: null };

/** Espera a que terminen los pegados seguidos, para hacer una sola llamada. */
export const PASTE_SETTLE_MS = 500;

interface StartOptions {
  /** El texto anterior, si se reemplazó entero: lo que se había completado es de otra oferta. */
  replacedText?: string;
  /** Vuelve a pedir también lo que ya había completado el LLM. */
  refill?: boolean;
  delayMs?: number;
}

/** Lo que había antes de una extracción, para volver ahí si no termina. */
interface Previous extends Pick<Extraction, 'completed' | 'estimatedFrom'> {
  values: Map<ExtractedField, string>;
  replacedText: string | undefined;
}

/**
 * Completa los campos vacíos de un formulario con lo que el LLM saca del texto de la oferta. Los campos no son
 * controlados: se escriben en el DOM, así lo tipeado antes de hidratar también cuenta como del usuario.
 */
export function useExtraction() {
  const [extraction, setExtraction] = useState(IDLE);
  /** Lo último que se guardó en el estado: una respuesta llega con el de otro render. */
  const latest = useRef(IDLE);
  const request = useRef<AbortController>(null);
  /** Lo que la respuesta puede escribir: un campo sale apenas el usuario lo toca. */
  const open = useRef(new Set<ExtractedField>());
  const previous = useRef<Previous>(null);
  const lastText = useRef('');
  /** Cada vez que se pegó una oferta sobre otra: el texto de antes y el de después. */
  const replacements = useRef<[string, string][]>([]);

  useEffect(() => () => request.current?.abort(), []);

  function update(changes: Partial<Extraction>) {
    latest.current = { ...latest.current, ...changes };
    setExtraction(latest.current);
  }

  async function start(form: HTMLFormElement, { replacedText, refill, delayMs = 0 }: StartOptions) {
    cancel(form);
    lastText.current = control(form, 'text').value;
    if (replacedText !== undefined) replacements.current.push([replacedText, lastText.current]);
    const { completed, estimatedFrom } = latest.current;
    const again = refill || replacedText !== undefined ? completed : [];
    const fields = EXTRACTED_FIELDS.filter((field) => {
      const { value, validity } = control(form, field);
      // Una fecha a medio escribir tiene `value` vacío.
      return !validity.badInput && (value === '' || again.includes(field));
    });
    if (fields.length === 0) return update({ outcome: { type: 'nothing_to_fill' } });

    const values = new Map(fields.map((field) => [field, control(form, field).value]));
    previous.current = { values, completed, estimatedFrom, replacedText };
    if (replacedText !== undefined) for (const field of again) write(form, field, '');
    open.current = new Set(fields);
    update({
      filling: fields,
      completed: completed.filter((field) => !fields.includes(field)),
      estimatedFrom: fields.includes('publishedOn') ? null : estimatedFrom,
      outcome: null,
    });

    const controller = new AbortController();
    request.current = controller;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    if (controller.signal.aborted) return;
    const result = await extract(control(form, 'text').value, controller.signal);
    if (controller.signal.aborted) return;
    if (result.ok) return fill(form, result.data);
    restore(form);
    const { message, fields: errors } = result.error;
    update({ filling: [], outcome: { type: 'failed', message: errors.text ?? message } });
  }

  function fill(form: HTMLFormElement, { publishedOnEstimatedFrom, ...values }: JobPostingExtraction) {
    const { completed, estimatedFrom } = latest.current;
    const found: ExtractedField[] = [];
    const missing: ExtractedField[] = [];
    const kept: ExtractedField[] = [];
    for (const field of open.current) {
      const input = control(form, field);
      // En el que tiene el foco, lo que llega se mezclaría con lo que se empieza a escribir.
      if (input.validity.badInput || input === document.activeElement) {
        if (input.value !== '') kept.push(field);
        continue;
      }
      input.value = values[field] ?? '';
      (values[field] === null ? missing : found).push(field);
    }
    const dateFrom = kept.includes('publishedOn') ? previous.current!.estimatedFrom : estimatedFrom;
    update({
      filling: [],
      completed: [...completed, ...kept, ...found],
      estimatedFrom: found.includes('publishedOn') ? publishedOnEstimatedFrom : dateFrom,
      outcome: { type: 'completed', found, missing },
    });
  }

  /** Vuelve a lo de antes, salvo que el texto ya sea el de otra oferta. */
  function restore(form: HTMLFormElement) {
    const { values, completed, estimatedFrom, replacedText } = previous.current!;
    if (replacedText !== undefined && control(form, 'text').value !== replacedText) return;
    const back = completed.filter((field) => open.current.has(field));
    for (const field of back) write(form, field, values.get(field)!);
    update({
      completed: [...latest.current.completed, ...back],
      estimatedFrom: back.includes('publishedOn') ? estimatedFrom : latest.current.estimatedFrom,
    });
  }

  function edited(name: string) {
    const isOther = (field: ExtractedField) => field !== name;
    open.current = new Set([...open.current].filter(isOther));
    update({ filling: latest.current.filling.filter(isOther), completed: latest.current.completed.filter(isOther) });
    if (latest.current.filling.length === 0) request.current?.abort();
  }

  /** Escribir, borrar, deshacer o rehacer: lo que llegue sería de otro texto, y lo completado puede ser de otra oferta. */
  function textEdited(form: HTMLFormElement) {
    const before = lastText.current;
    const text = control(form, 'text').value;
    lastText.current = text;
    const isBack = latest.current.filling.length > 0 && previous.current?.replacedText === text;
    cancel(form);
    const isUndone = replacements.current.some((pair) => pair.includes(before) && pair.includes(text));
    if (isBack || before === text || !(isUndone || isAnotherText(before, text))) return;
    for (const field of latest.current.completed) write(form, field, '');
    update({ completed: [], estimatedFrom: null, outcome: null });
  }

  function cancel(form: HTMLFormElement) {
    if (latest.current.filling.length === 0) return;
    request.current?.abort();
    restore(form);
    update({ filling: [] });
  }

  return { extraction, start, edited, textEdited, cancel };
}

/** Una corrección deja igual casi todo lo que hay antes y después de ella. */
function isAnotherText(before: string, after: string): boolean {
  const shortest = Math.min(before.length, after.length);
  if (after.trim() === '') return true;
  let start = 0;
  while (start < shortest && before[start] === after[start]) start++;
  let end = 0;
  while (end < shortest - start && before.at(-1 - end) === after.at(-1 - end)) end++;
  return start + end < shortest / 2;
}

/** Asignar un valor borra una fecha a medio escribir, aunque sea el mismo. */
function write(form: HTMLFormElement, field: ExtractedField, value: string) {
  const input = control(form, field);
  if (!input.validity.badInput) input.value = value;
}

/** Nunca tira: todo error vuelve como `{ ok: false, error }`. */
async function extract(text: string, signal: AbortSignal): Promise<ActionResult<JobPostingExtraction>> {
  try {
    const response = await fetch(EXTRACTION_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, today: localToday() }),
      signal,
    });
    return (await response.json()) as ActionResult<JobPostingExtraction>;
  } catch (error) {
    return failure(error);
  }
}

const control = (form: HTMLFormElement, name: string) =>
  form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;

/** `toISOString` da el día en UTC: en Argentina, después de las 21 ya es mañana. */
function localToday(): string {
  const now = new Date();
  const [month, day] = [now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0'));
  return `${now.getFullYear()}-${month}-${day}`;
}
