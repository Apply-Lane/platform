// La API de Claude para los recorridos: contesta según la key, así ningún test llama al proveedor de verdad.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = 4010;
const POSTINGS = process.env.JOB_POSTINGS_DIR ?? '/job-postings';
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

const replies = existsSync(POSTINGS) ? JSON.parse(readFileSync(`${POSTINGS}/replies.json`, 'utf8')) : {};
const postings = Object.keys(replies).length ? readdirSync(POSTINGS).filter((file) => file.endsWith('.txt')) : [];
const NOTHING = { company: null, role: null, location: null, publishedQuote: null };

/** La respuesta para una de las ofertas de ejemplo del back; para otro texto, que no encontró nada. */
function extraction(input) {
  const file = postings.find((name) => input.includes(readFileSync(`${POSTINGS}/${name}`, 'utf8').trim()));
  return file ? replies[file.replace('.txt', '')] : NOTHING;
}

/** Pedidos que esperan: una oferta con «hold-<id>» no se contesta hasta que llega otra con «release-<id>». */
const held = new Map();

function answer(input, response) {
  const send = (value) => {
    const text = JSON.stringify(value);
    response.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        model: 'claude-test-large',
        content: [{ type: 'text', text }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 120, output_tokens: 30 },
      }),
    );
  };
  const [, command, id] = /\b(hold|release|status)-([0-9a-f]+)\b/.exec(input) ?? [];
  if (command === 'hold') {
    const entry = { state: 'waiting', release: () => send(extraction(input)) };
    held.set(id, entry);
    response.once('close', () => (entry.state = response.writableFinished ? 'answered' : 'cancelled'));
    return;
  }
  if (command === 'release') held.get(id)?.release();
  // El texto de «status» trae las palabras posibles: el back descarta lo que no está en la oferta.
  send(command === 'status' ? { ...NOTHING, company: held.get(id)?.state ?? 'unknown' } : extraction(input));
}

const server = createServer(async (request, response) => {
  const key = request.headers.authorization ?? '';
  if (key.includes('-slow-')) return;
  if (key.includes('-down-')) return request.socket.destroy();
  let body = '';
  for await (const chunk of request) body += chunk;
  if (key.includes('-valid-') && request.method === 'POST') {
    return answer(JSON.parse(body).messages[0].content, response);
  }
  const [status, reply] = key.includes('-valid-') ? [200, models] : [401, invalidKey];
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
});
server.listen(PORT, '127.0.0.1');
