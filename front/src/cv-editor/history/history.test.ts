import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { createDocument } from '../document';
import { emptyContent, fullContent } from '../test-content';
import { createHistory } from './history';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

type Job = CvContent['experience'][number];

function setUp(content: CvContent = emptyContent) {
  const document = createDocument(content);
  const history = createHistory(document);
  const { change } = history;
  const contact = (next: Partial<CvContent['contact']>) =>
    change((current) => ({ ...current, contact: { ...current.contact, ...next } }));
  const jobs = (update: (jobs: Job[]) => Job[]) =>
    change((current) => ({ ...current, experience: update(current.experience) }));
  const job = (index: number, next: Partial<Job>) =>
    jobs((current) => current.map((other, position) => (position === index ? { ...other, ...next } : other)));
  /** Una tecla por vez, como en un campo. */
  const typeName = (text: string) => {
    for (const letter of text) contact({ fullName: document.current().contact.fullName + letter });
  };
  const summary = (text: string) =>
    change((current) => ({ ...current, summary: { id: current.summary?.id ?? 'summary-id', text } }));
  return { document, history, contact, jobs, job, typeName, summary, name: () => document.current().contact.fullName };
}

describe('Historial de un CV', () => {
  it('deshace en orden inverso y rehace en el orden en que se hizo', () => {
    const { document, history, contact, summary } = setUp();
    const contents = [document.current()];
    contact({ email: 'ana@example.com' });
    contents.push(document.current());
    summary('Backend.');
    contents.push(document.current());
    contact({ phone: '1155550100' });
    contents.push(document.current());

    for (const content of contents.slice(0, -1).reverse()) {
      expect(history.state().canUndo).toBe(true);
      history.undo();
      expect(document.current()).toBe(content);
    }
    expect(history.state()).toEqual({ canUndo: false, canRedo: true });
    expect(history.undo()).toBeUndefined();

    for (const content of contents.slice(1)) {
      history.redo();
      expect(document.current()).toBe(content);
    }
    expect(history.state()).toEqual({ canUndo: true, canRedo: false });
    expect(history.redo()).toBeUndefined();
    expect(document.current()).toBe(contents.at(-1));
  });

  it('una edición nueva después de deshacer borra lo que se podía rehacer', () => {
    const { history, contact, name } = setUp();
    contact({ fullName: 'Ana Ejemplo' });
    history.undo();
    contact({ fullName: 'Beto Prueba' });

    expect(history.state()).toEqual({ canUndo: true, canRedo: false });
    history.redo();
    expect(name()).toBe('Beto Prueba');
    history.undo();
    expect(name()).toBe('');
  });

  it('un cambio sin efecto no es un paso', () => {
    const { history, contact } = setUp();
    contact({ fullName: 'Ana Ejemplo' });
    history.undo();

    history.change((content) => content);
    contact({ headline: '' });

    expect(history.state()).toEqual({ canUndo: false, canRedo: true });
  });

  it('recuerda hasta 200 pasos', () => {
    const { history, contact } = setUp();
    for (let step = 0; step < 250; step++) contact({ email: `ana-${step}@example.com`, phone: `11${step}` });

    let undone = 0;
    while (history.undo()) undone++;
    expect(undone).toBe(200);
  });

  it('se vacía si el documento cambia por otro lado, como al descartar o al retomar un borrador', () => {
    const { document, history, contact } = setUp();
    contact({ fullName: 'Ana Ejemplo' });
    contact({ email: 'ana@example.com' });
    history.undo();
    const heard = vi.fn();
    history.subscribe(heard);

    document.change(() => fullContent);

    expect(history.state()).toEqual({ canUndo: false, canRedo: false });
    expect(heard).toHaveBeenCalled();
    history.undo();
    expect(document.current()).toBe(fullContent);
  });
});

describe('Qué es un paso al escribir', () => {
  it('lo que se escribe de corrido, también con correcciones de a una letra', () => {
    const { history, contact, typeName, name } = setUp();
    typeName('Ana Ejemplp');
    contact({ fullName: 'Ana Ejempl' });
    typeName('o');

    history.undo();
    expect(name()).toBe('');
    expect(history.state().canUndo).toBe(false);
    history.redo();
    expect(name()).toBe('Ana Ejemplo');
  });

  it('escribir encima de una selección es un solo paso, aparte de lo anterior', () => {
    const { history, contact, typeName, name } = setUp();
    typeName('Viejo texto');
    contact({ fullName: 'H' });
    typeName('ola mundo');

    history.undo();
    expect(name()).toBe('Viejo texto');
    history.undo();
    expect(name()).toBe('');
    history.redo();
    history.redo();
    expect(name()).toBe('Hola mundo');
  });

  it('una pausa de un segundo empieza otro', () => {
    const { history, typeName, name } = setUp();
    typeName('Ana');
    vi.advanceTimersByTime(900);
    typeName(' Ej');
    vi.advanceTimersByTime(1000);
    typeName('emplo');

    history.undo();
    expect(name()).toBe('Ana Ej');
    history.undo();
    expect(name()).toBe('');
  });

  it('cambiar de campo empieza otro, aunque se vuelva enseguida', () => {
    const { history, contact, typeName, name } = setUp();
    typeName('Ana');
    contact({ email: 'a' });
    typeName(' E');

    history.undo();
    expect(name()).toBe('Ana');
    history.undo();
    history.undo();
    expect(name()).toBe('');
  });

  it('pegar, o borrar algo seleccionado, es un paso aparte de lo que se escribió antes y después', () => {
    const { history, contact, typeName, name } = setUp();
    typeName('Ana');
    contact({ fullName: 'Ana Ejemplo' });
    typeName(' G');
    contact({ fullName: '' });

    const undone = [1, 2, 3, 4].map(() => {
      history.undo();
      return name();
    });
    expect(undone).toEqual(['Ana Ejemplo G', 'Ana Ejemplo', 'Ana', '']);
  });

  it('después de deshacer y rehacer, lo que se escribe no se suma al paso anterior', () => {
    const { history, typeName, name } = setUp();
    typeName('Ana');
    history.undo();
    history.redo();
    typeName('B');

    history.undo();
    expect(name()).toBe('Ana');
  });

  it('lo que se escribe enseguida después de deshacer es otro paso', () => {
    const { history, contact, typeName, name } = setUp();
    typeName('Ana');
    contact({ email: 'a' });
    contact({ email: 'ab' });
    history.undo();
    contact({ email: 'c' });
    history.undo();
    expect(name()).toBe('Ana');
    expect(history.state()).toEqual({ canUndo: true, canRedo: true });
  });

  it('escribir y borrar todo enseguida no deja un paso que no hace nada', () => {
    const { history, summary, contact } = setUp();
    summary('A');
    summary('');
    contact({ headline: 'B' });
    contact({ headline: '' });

    expect(history.state().canUndo).toBe(false);
  });

  it('una composición del teclado es un solo paso, aunque reemplace varias letras y tarde', () => {
    const { history, typeName, contact, name } = setUp();
    typeName('A');
    history.compose(true);
    contact({ fullName: 'Aに' });
    vi.advanceTimersByTime(5000);
    contact({ fullName: 'Aにほん' });
    contact({ fullName: 'A日本' });
    history.compose(false);

    history.undo();
    expect(name()).toBe('');
  });

  it('las tecnologías, que se guardan partidas por comas, también', () => {
    const { history, document } = setUp({
      ...emptyContent,
      projects: [{ ...fullContent.projects[0]!, technologies: [] }],
    });
    const technologies = (names: string[]) =>
      history.change((current) => ({ ...current, projects: [{ ...current.projects[0]!, technologies: names }] }));
    for (const names of [['G'], ['Go'], ['Go', 'C'], ['Go', 'CS'], ['GoCS'], ['Go', 'CS']]) technologies(names);

    history.undo();
    expect(document.current().projects[0]!.technologies).toEqual([]);
    expect(history.state().canUndo).toBe(false);
  });
});

describe('Lo que está a medio escribir en un campo', () => {
  it('deshacer lo descarta primero, sin tocar el documento', () => {
    const { history, contact, name } = setUp();
    contact({ fullName: 'Ana Ejemplo' });
    const reset = vi.fn();
    history.unfinished('experience.0.dates.start', reset);

    expect(history.undo()).toEqual({ target: 'experience.0.dates.start' });
    expect(reset).toHaveBeenCalledOnce();
    expect(name()).toBe('Ana Ejemplo');

    history.undo();
    expect(name()).toBe('');
  });

  it('se sabe si hay algo así, aunque ya no se pueda deshacer, y vaciar el historial lo descarta', () => {
    const { history, contact } = setUp();
    const reset = vi.fn();
    const complete = history.unfinished('experience.0.dates.start', reset);
    for (let index = 0; index < 201; index++) contact({ headline: `Título ${'x'.repeat(index * 2)}` });
    expect(history.hasUnfinished()).toBe(true);

    complete();
    expect(history.hasUnfinished()).toBe(false);

    history.unfinished('experience.0.dates.start', reset);
    history.clear();
    expect(reset).toHaveBeenCalledOnce();
    expect(history.hasUnfinished()).toBe(false);
  });

  it('es una edición nueva: ya no se puede rehacer lo deshecho', () => {
    const { history, contact } = setUp();
    contact({ fullName: 'Ana Ejemplo' });
    history.undo();
    expect(history.state().canRedo).toBe(true);

    history.unfinished('experience.0.dates.start', () => {});

    expect(history.state()).toEqual({ canUndo: true, canRedo: false });
  });

  it('respeta el orden, y si se completa deja de contar', () => {
    const { history, contact, name } = setUp();
    const reset = vi.fn();
    const complete = history.unfinished('experience.0.dates.start', reset);
    contact({ fullName: 'Ana Ejemplo' });

    history.undo();
    expect(name()).toBe('');
    expect(reset).not.toHaveBeenCalled();
    expect(history.state().canUndo).toBe(true);
    complete();
    expect(history.state().canUndo).toBe(false);
  });
});

describe('A dónde va el foco al deshacer y rehacer', () => {
  const [first, second] = fullContent.experience as [Job, Job];
  const third: Job = { ...second, id: 'third' };
  const two = { ...emptyContent, experience: [first, second] };

  it('al campo, con el cursor donde terminó el cambio', () => {
    const { history, job } = setUp(two);
    job(1, { role: 'Analista funcional' });
    job(1, { role: 'Analista senior funcional' });

    expect(history.undo()).toEqual({ target: 'experience.1.role', caret: 9 });
    expect(history.redo()).toEqual({ target: 'experience.1.role', caret: 'Analista senior '.length });
  });

  it('al resumen, también si vuelve a no existir', () => {
    const { history, summary } = setUp();
    summary('Backend.');
    expect(history.undo()).toMatchObject({ target: 'summary.text' });
    expect(history.redo()).toMatchObject({ target: 'summary.text' });
  });

  it('a la fecha y a la casilla', () => {
    const { history, job } = setUp(two);
    job(0, { dates: { start: '2020-03', end: null, current: false } });
    job(0, { dates: { start: '2020-03', end: '2021', current: false } });
    job(0, { dates: { start: '2020-03', end: null, current: true } });

    expect(history.undo()).toMatchObject({ target: 'experience.0.dates.current' });
    expect(history.undo()).toMatchObject({ target: 'experience.0.dates.end.year' });
    job(0, { dates: { start: '2020', end: null, current: false } });
    expect(history.undo()).toMatchObject({ target: 'experience.0.dates.start.month' });
  });

  it('al elemento que vuelve, o al que queda en su lugar', () => {
    const { history, jobs } = setUp(two);
    jobs((current) => current.filter(({ id }) => id !== second.id));

    expect(history.undo()).toEqual({ target: second.id });
    expect(history.redo()).toEqual({ target: first.id });
    history.undo();
    jobs((current) => [third, ...current]);
    expect(history.undo()).toEqual({ target: first.id });
    expect(history.redo()).toEqual({ target: third.id });
  });

  it('a la sección, si no queda ninguno', () => {
    const { history, jobs } = setUp();
    jobs(() => [first]);
    expect(history.undo()).toEqual({ target: 'experience' });
  });

  it('al que se movió, aunque sean dos', () => {
    const { history, jobs } = setUp(two);
    jobs(([a, b]) => [b!, a!]);
    history.moved(first.id);
    expect(history.undo()).toEqual({ target: first.id });
    expect(history.redo()).toEqual({ target: first.id });

    jobs(([b, a]) => [a!, b!]);
    history.moved(second.id);
    expect(history.undo()).toEqual({ target: second.id });
  });

  it('al bullet que se partió, y al nuevo al rehacer', () => {
    const [bullet] = first.bullets;
    const { history, job } = setUp({ ...emptyContent, experience: [{ ...first, bullets: [bullet!] }] });
    job(0, {
      bullets: [
        { ...bullet!, text: 'Uno' },
        { id: 'new', text: 'Dos' },
      ],
    });

    expect(history.undo()).toMatchObject({ target: 'experience.0.bullets.0.text' });
    expect(history.redo()).toEqual({ target: 'new' });
  });
});
