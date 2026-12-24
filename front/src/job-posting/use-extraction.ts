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
  /** El fragmento del que se calculó la fecha, si la oferta no la da exacta. */
  estimatedFrom: string | null;
  outcome: ExtractionOutcome | null;
}

const IDLE: Extraction = { filling: [], completed: [], estimatedFrom: null, outcome: null };

/**
 * Completa los campos vacíos de un formulario con lo que el LLM saca del texto de la oferta. Los campos no son
 * controlados: se escriben en el DOM, así lo tipeado antes de hidratar también cuenta como del usuario.
 */
export function useExtraction() {
  const [extraction, setExtraction] = useState(IDLE);
  const request = useRef<AbortController>(null);
  /** Lo que la respuesta puede escribir: un campo sale apenas el usuario lo toca. */
  const open = useRef(new Set<ExtractedField>());

  useEffect(() => () => request.current?.abort(), []);

  async function start(form: HTMLFormElement) {
    request.current?.abort();
    const fields = EXTRACTED_FIELDS.filter(
      (field) => extraction.completed.includes(field) || control(form, field).value === '',
    );
    // Lo que completó el LLM puede ser de otra oferta: si esta extracción falla, no queda.
    for (const field of fields) control(form, field).value = '';
    open.current = new Set(fields);
    if (fields.length === 0) return setExtraction({ ...IDLE, outcome: { type: 'nothing_to_fill' } });

    const controller = new AbortController();
    request.current = controller;
    setExtraction({ ...IDLE, filling: fields });
    const result = await extract(control(form, 'text').value, controller.signal);
    if (controller.signal.aborted) return;
    if (!result.ok) {
      const { message, fields } = result.error;
      return setExtraction({ ...IDLE, outcome: { type: 'failed', message: fields.text ?? message } });
    }

    const { publishedOnEstimatedFrom, ...values } = result.data;
    const found: ExtractedField[] = [];
    const missing: ExtractedField[] = [];
    for (const field of open.current) {
      const input = control(form, field);
      // Una fecha a medio escribir tiene `value` vacío y no avisa con un evento.
      if (input.validity.badInput) continue;
      input.value = values[field] ?? '';
      (values[field] === null ? missing : found).push(field);
    }
    setExtraction({
      filling: [],
      completed: found,
      estimatedFrom: found.includes('publishedOn') ? publishedOnEstimatedFrom : null,
      outcome: { type: 'completed', found, missing },
    });
  }

  function edited(name: string) {
    const isOther = (field: ExtractedField) => field !== name;
    open.current = new Set([...open.current].filter(isOther));
    setExtraction((current) => ({
      ...current,
      filling: current.filling.filter(isOther),
      completed: current.completed.filter(isOther),
    }));
  }

  function cancel() {
    request.current?.abort();
    setExtraction((current) => ({ ...current, filling: [] }));
  }

  return { extraction, start, edited, cancel };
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
