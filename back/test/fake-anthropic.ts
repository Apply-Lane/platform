import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface ProviderRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

type Reply = { status: number; body: unknown } | 'hang';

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
  const queue: Reply[] = [];

  const server = createServer(async (request, response) => {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const [path] = (request.url ?? '').split('?');
    requests.push({ method: request.method ?? '', path, headers: request.headers, body: raw ? JSON.parse(raw) : {} });
    const reply = queue.shift() ?? {
      status: 200,
      body: { data: MODELS, has_more: false, first_id: null, last_id: null },
    };
    if (reply === 'hang') return;
    response.writeHead(reply.status, { 'content-type': 'application/json' }).end(JSON.stringify(reply.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    port,
    url: `http://127.0.0.1:${port}`,
    requests,
    /** Sin respuestas en la cola, contesta la lista de modelos. */
    reply: (status: number, body: unknown) => void queue.push({ status, body }),
    hang: () => void queue.push('hang'),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

export type FakeAnthropic = Awaited<ReturnType<typeof startFakeAnthropic>>;
