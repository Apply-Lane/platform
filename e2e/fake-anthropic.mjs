// La API de Claude para los recorridos: contesta según la key, así ningún test llama al proveedor de verdad.
import { createServer } from 'node:http';

const PORT = 4010;
const supported = { supported: true };
const capabilities = { structured_outputs: supported, effort: { ...supported, low: supported, medium: supported } };
const model = (id, display_name) => ({ type: 'model', id, display_name, lifecycle: 'active', capabilities });
const models = {
  data: [model('claude-test-large', 'Claude Prueba Grande'), model('claude-test-small', 'Claude Prueba Chico')],
  has_more: false,
  first_id: 'claude-test-large',
  last_id: 'claude-test-small',
};
const invalidKey = { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } };

const server = createServer((request, response) => {
  const key = request.headers.authorization ?? '';
  if (key.includes('-slow-')) return;
  const [status, body] = key.includes('-valid-') ? [200, models] : [401, invalidKey];
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
});
server.listen(PORT, '127.0.0.1');
