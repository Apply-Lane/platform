// Un proveedor de mentira que habla como la API de Claude, para ensayar run-llm.sh sin gastar un token ni salir a la red.
// Contesta la respuesta perfecta del CV que reconoce en el texto, y una de cada cuatro veces, la que tiene errores.
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { flawedReply, perfectReply } from './perfect_reply.mjs';

const folder = new URL('../cvs/', import.meta.url);
const cvs = await Promise.all((await readdir(folder)).map(async (file) => JSON.parse(await readFile(new URL(file, folder), 'utf8'))));
const supported = { supported: true };
const capabilities = { structured_outputs: supported, effort: { ...supported, low: supported, medium: supported } };
const model = { type: 'model', id: 'claude-fake', display_name: 'Claude de mentira', lifecycle: 'active', capabilities };
let count = 0;

createServer(async (request, response) => {
  let raw = '';
  for await (const chunk of request) raw += chunk;
  const send = (body) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  if (request.method === 'GET') return send({ data: [model], has_more: false, first_id: null, last_id: null });
  const { messages, output_config } = JSON.parse(raw);
  const text = messages[0].content.replace(/\s+/g, ' ');
  const cv = cvs.find(({ content }) => text.includes(content.contact.fullName));
  const reply = ++count % 4 === 0 ? flawedReply(cv) : perfectReply(cv);
  if (output_config?.format?.type !== 'json_schema') return response.writeHead(400).end('{}');
  send({
    id: 'msg_fake', type: 'message', role: 'assistant', model: 'claude-fake', stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify(reply) }], usage: { input_tokens: 1, output_tokens: 1 },
  });
}).listen(9911, '127.0.0.1');
