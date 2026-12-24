import 'server-only';
import { read, serverApi } from '@/api/server';

export const loadLocalAccount = () => read(serverApi().GET('/api/account'));
