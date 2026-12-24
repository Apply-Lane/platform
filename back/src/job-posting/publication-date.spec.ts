import { describe, expect, it } from 'vitest';
import { readPublicationDate } from './publication-date.js';

const read = (text: string, language: 'es' | 'en' = 'es', today = '2026-12-23') => {
  const result = readPublicationDate({ text, before: '', after: '' }, { today, dayFirst: language === 'es' });
  return result && { date: result.date, estimated: result.estimated };
};

describe('Fecha de publicación que dice un fragmento', () => {
  it.each([
    ['Publicada el 30 de noviembre de 2026', '2026-11-30'],
    ['Publicado: 5 dic. 2026', '2026-12-05'],
    ['1º de diciembre del 2026', '2026-12-01'],
    ['1° de diciembre de 2026', '2026-12-01'],
    ['Published on November 30, 2026', '2026-11-30'],
    ['Posted Nov 30th, 2026', '2026-11-30'],
    ['Posted 30 November 2026', '2026-11-30'],
    ['datePosted 2026-11-30T14:05:00Z', '2026-11-30'],
    ['Publicada el 30/11/2026', '2026-11-30'],
    ['Posted 11/30/2026', '2026-11-30'],
    ['Posted 12/12/2026', '2026-12-12'],
    ['30-nov-2026', '2026-11-30'],
    ['30-nov-26', '2026-11-30'],
    ['30/Nov/2026', '2026-11-30'],
  ])('completa: «%s»', (text, date) => {
    expect(read(text, 'en')).toEqual({ date, estimated: false });
  });

  it.each([
    ['Hace 3 días', '2026-12-20'],
    ['Publicado hace una semana', '2026-12-16'],
    ['hace 5 horas', '2026-12-23'],
    ['Publicada hoy', '2026-12-23'],
    ['Publicada ayer', '2026-12-22'],
    ['Posted 2 weeks ago', '2026-12-09'],
    ['a month ago', '2026-11-23'],
    ['3d ago', '2026-12-20'],
    ['Posted by recruiter 3 days ago', '2026-12-20'],
    ['Posted Today', '2026-12-23'],
    ['Posted yesterday', '2026-12-22'],
    ['Publicada antes de ayer', '2026-12-21'],
    ['Publicada anteayer', '2026-12-21'],
    ['Posted the day before yesterday', '2026-12-21'],
    ['Hace 3 días · Más de 100 postulantes', '2026-12-20'],
  ])('relativa, desde el día de la carga: «%s»', (text, date) => {
    expect(read(text)).toEqual({ date, estimated: true });
  });

  it('restar meses y cambiar de año no inventa días', () => {
    expect(read('hace 1 mes', 'es', '2026-03-31')?.date).toBe('2026-02-28');
    expect(read('hace 3 días', 'es', '2027-01-02')?.date).toBe('2026-12-30');
  });

  it('sin el año, es la última vez que pasó ese día, y hay que revisarla', () => {
    expect(read('Publicada el 5 de diciembre')).toEqual({ date: '2026-12-05', estimated: true });
    expect(read('Posted Dec 24', 'en')).toMatchObject({ date: '2026-12-24', estimated: true });
    expect(read('Posted Dec 28', 'en', '2027-01-04')).toEqual({ date: '2026-12-28', estimated: true });
  });

  it('con día y mes en números, en español va primero el día; en inglés no se sabe', () => {
    expect(read('Publicada el 10/11/2026', 'es')).toEqual({ date: '2026-11-10', estimated: true });
    expect(read('10/11', 'es')).toEqual({ date: '2026-11-10', estimated: true });
    expect(read('Posted 10/11/2026', 'en')).toBeNull();
    expect(read('Posted 10/11', 'en')).toBeNull();
  });

  it.each([
    'Hace más de 30 días',
    'Posted 30+ days ago',
    'more than 30 days ago',
    'hace unos días',
    '2 weeks and 3 days ago',
    'Hace 2 semanas y 3 días',
    'hace un año y medio',
    'less than a week ago',
    '2 days before yesterday',
    'Posted Dec 5-12',
    'Publicada el 5 de diciembre de 1999',
    'Publicada el lunes',
    '3 días por semana',
    'Publicada el 1/12/2026, cierra el 15/12/2026',
    'Publicada el 30 de febrero de 2026',
    'Se publica el 15 de enero de 2027',
    'Publicada en 2026',
    '',
  ])('queda vacía: «%s»', (text) => {
    expect(read(text)).toBeNull();
  });
});
