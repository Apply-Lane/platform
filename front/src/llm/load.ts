import 'server-only';
import { cache } from 'react';
import { serverApi, toResult } from '@/api/server';

/** La sidebar y la pantalla la piden en el mismo render: `cache` hace un solo pedido. */
export const loadLlmSettings = cache(() => toResult(serverApi().GET('/api/llm/settings')));

export const loadChatGptStatus = () => toResult(serverApi().GET('/api/llm/chatgpt'));
