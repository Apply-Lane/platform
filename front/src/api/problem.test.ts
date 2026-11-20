import { describe, expect, it } from 'vitest';
import { ApiError, describeError, type Problem } from './problem';

const notFound: Problem = {
  status: 404,
  code: 'not_found',
  title: 'No encontrado',
  detail: 'El recurso pedido no existe.',
};

describe('describeError', () => {
  it('convierte un error del back en un texto que dice qué pasó y qué hacer', () => {
    expect(describeError(notFound)).toEqual({
      message: 'No encontramos lo que buscabas. Puede que se haya borrado: volvé atrás y probá de nuevo.',
      fields: {},
    });
  });

  it('da el mismo texto si el error llega envuelto en un ApiError', () => {
    expect(describeError(new ApiError(404, notFound))).toEqual(describeError(notFound));
  });

  it('en un error de validación, deja cada problema junto al nombre de su campo', () => {
    const problem: Problem = {
      status: 400,
      code: 'validation_failed',
      title: 'Datos inválidos',
      detail: 'Hay campos con problemas: «name», «items.0.title».',
      errors: [
        { field: 'name', code: 'required', detail: 'Falta este campo.' },
        { field: 'items.0.title', code: 'too_long', detail: 'El valor supera el largo máximo.' },
      ],
    };

    expect(describeError(problem)).toEqual({
      message: 'Hay datos para revisar. Corregí los campos marcados y volvé a intentar.',
      fields: {
        name: 'Completá este campo.',
        'items.0.title': 'Es demasiado largo. Acortalo y volvé a intentar.',
      },
    });
  });

  it('si el back no respondió, dice que no se pudo conectar', () => {
    expect(describeError(new TypeError('fetch failed')).message).toBe(
      'No se pudo conectar con Apply Lane. Revisá que la app esté levantada y volvé a intentar.',
    );
  });

  it.each([
    ['un code que este front todavía no conoce', { ...notFound, code: 'llm_key_rejected' }],
    ['una respuesta que no tiene la forma de la API', { message: 'boom' }],
    ['nada', undefined],
  ])('con %s cae en un texto genérico, nunca en uno vacío', (_, error) => {
    expect(describeError(error)).toEqual({
      message: 'Algo falló en Apply Lane. Probá de nuevo en unos segundos.',
      fields: {},
    });
  });

  it('nunca muestra el detalle crudo del back', () => {
    const { message } = describeError({ ...notFound, detail: 'tabla accounts' });

    expect(message).not.toContain('accounts');
  });
});
