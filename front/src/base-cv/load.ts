import 'server-only';
import { read, serverApi, toResult } from '@/api/server';

export const loadBaseCvs = () => toResult(serverApi().GET('/api/base-cvs'));

export const loadBaseCv = (id: string) => read(serverApi().GET('/api/base-cvs/{id}', { params: { path: { id } } }));
