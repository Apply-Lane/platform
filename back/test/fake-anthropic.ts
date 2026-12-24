import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { deferred } from './deferred.js';

export interface ProviderRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

interface Reply {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
  /** La respuesta espera a que se cumpla. */
  after?: Promise<void>;
  /** Manda los encabezados y la mitad del cuerpo, y no termina. */
  cut?: boolean;
}

interface Hang {
  onClose: () => void;
}

const supported = { supported: true };
const CAPABILITIES = { structured_outputs: supported, effort: { ...supported, low: supported, medium: supported } };

/** Un modelo como los que devuelve `GET /v1/models`. Los nombres son inventados. */
export function model(id: string, name: string, overrides: object = {}) {
  return { type: 'model', id, display_name: name, lifecycle: 'active', capabilities: CAPABILITIES, ...overrides };
}

export const MODELS = [
  model('claude-test-large', 'Claude Prueba Grande'),
  model('claude-test-small', 'Claude Prueba Chico'),
];

export function message(value: unknown, overrides: object = {}) {
  return {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-test-large',
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
    stop_reason: 'end_turn',
    usage: { input_tokens: 120, output_tokens: 30 },
    ...overrides,
  };
}

export function apiError(type: string, text: string, details?: object) {
  return { type: 'error', error: { type, message: text, ...(details && { details }) }, request_id: 'req_test' };
}

/** Un servidor HTTP local que contesta como la API de Claude: el SDK de verdad le habla por la red. */
export async function startFakeAnthropic() {
  const requests: ProviderRequest[] = [];
  const queue: (Reply | Hang)[] = [];

  const server = createServer(async (request, response) => {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const [path] = (request.url ?? '').split('?');
    requests.push({ method: request.method ?? '', path, headers: request.headers, body: raw ? JSON.parse(raw) : {} });
    const reply: Reply | Hang = queue.shift() ?? {
      status: 200,
      body: { data: MODELS, has_more: false, first_id: null, last_id: null },
    };
    if ('onClose' in reply) return void response.once('close', reply.onClose);
    await reply.after;
    const body = JSON.stringify(reply.body);
    response.writeHead(reply.status, { 'content-type': 'application/json', ...reply.headers });
    if (reply.cut) response.write(body.slice(0, body.length / 2));
    else response.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    port,
    url: `http://127.0.0.1:${port}`,
    requests,
    /** Sin respuestas en la cola, contesta la lista de modelos. */
    reply: (status: number, body: unknown, options: Pick<Reply, 'headers' | 'cut'> = {}) =>
      void queue.push({ status, body, ...options }),
    /** Como `reply`, pero contesta recién cuando se llama a la función que devuelve. */
    hold(status = 200, body: unknown = { data: MODELS, has_more: false, first_id: null, last_id: null }) {
      const { promise, resolve } = deferred<void>();
      queue.push({ status, body, after: promise });
      return () => resolve();
    },
    /** No contesta. `onClose` avisa cuando quien pidió corta. */
    hang: (onClose = () => {}) => void queue.push({ onClose }),
    /** Cierra las conexiones que quedaron abiertas: el próximo pedido abre otra. */
    dropIdle: () => server.closeIdleConnections(),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

export type FakeAnthropic = Awaited<ReturnType<typeof startFakeAnthropic>>;
