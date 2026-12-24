// @vitest-environment node
import { expect, it } from 'vitest';
import { PUT } from './route';

it('un pedido que no es JSON recibe un 400 que dice por qué', async () => {
  const request = new Request('http://front.test/base-cvs/b1/content', { method: 'PUT', body: '{' });
  const response = await PUT(request, { params: Promise.resolve({ id: 'b1' }) });

  expect(response.status).toBe(400);
  expect(response.headers.get('content-type')).toBe('application/problem+json');
  expect(await response.json()).toMatchObject({ status: 400, code: 'bad_request' });
});
