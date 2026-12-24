// @vitest-environment node
import { expect, it } from 'vitest';
import { POST } from './route';

it('un pedido que no es JSON recibe un 400 que dice por qué', async () => {
  const response = await POST(new Request('http://front.test/cv-preview', { method: 'POST', body: '{' }));

  expect(response.status).toBe(400);
  expect(response.headers.get('content-type')).toBe('application/problem+json');
  expect(await response.json()).toMatchObject({ status: 400, code: 'bad_request' });
});
