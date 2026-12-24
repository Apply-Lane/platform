import { NextRequest } from 'next/server';
import { expect, it } from 'vitest';
import { proxy } from '../../proxy';

const open = (host: string) => proxy(new NextRequest('http://localhost:3000/', { headers: { host } }));

it.each(['localhost:3000', 'LOCALHOST', '127.0.0.1:3250', '[::1]:3000'])('atiende en %s', (host) => {
  expect(open(host).headers.get('x-middleware-next')).toBe('1');
});

it.each(['cv.example', 'localhost.cv.example:3000', '127.0.0.1.cv.example', '192.168.0.10:3000', ''])(
  'en «%s» no muestra nada: otro sitio puede apuntar su dominio a esta máquina',
  async (host) => {
    const response = open(host);

    expect(response.status).toBe(403);
    expect(await response.text()).toBe('Apply Lane solo se abre desde esta máquina, en localhost.');
  },
);
