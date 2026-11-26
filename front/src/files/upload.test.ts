import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, oversizedFile } from './upload';

function file(bytes: number, name = 'cv.pdf'): File {
  return new File([new Uint8Array(bytes)], name, { type: 'application/pdf' });
}

describe('oversizedFile: el tope de las subidas', () => {
  it('deja pasar un formulario cuyos archivos juntos entran en el tope', () => {
    const form = new FormData();
    form.append('name', 'CV de producto');
    form.append('file', file(MAX_UPLOAD_BYTES / 2));
    form.append('extra', file(MAX_UPLOAD_BYTES / 2));

    expect(oversizedFile(form)).toBeUndefined();
  });

  it('un archivo más grande que el tope lleva el error en su campo', () => {
    const form = new FormData();
    form.append('file', file(MAX_UPLOAD_BYTES + 1));

    expect(oversizedFile(form)).toMatchObject({
      code: 'payload_too_large',
      fields: { file: 'El archivo pesa más de 5 MB. Elegí uno más liviano.' },
    });
  });

  it('dos archivos que entran solos pero no juntos: el error va en el que hace pasar el tope', () => {
    const form = new FormData();
    form.append('first', file(3 * 1024 * 1024));
    form.append('second', file(3 * 1024 * 1024));

    expect(oversizedFile(form)).toMatchObject({
      code: 'payload_too_large',
      fields: { second: 'Los archivos juntos pesan más de 5 MB. Elegí archivos más livianos.' },
    });
  });
});
