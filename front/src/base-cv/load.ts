import { cache } from 'react';
import 'server-only';
import { read, serverApi, toResult } from '@/api/server';

/** Una sola vez por render: la lista y el contador de la barra lateral dicen lo mismo. */
export const loadBaseCvs = cache(() => toResult(serverApi().GET('/api/base-cvs')));

export const loadBaseCv = (id: string) => read(serverApi().GET('/api/base-cvs/{id}', { params: { path: { id } } }));
