import { env } from 'node:process';
import { databaseUrl } from '../config/index.js';

export const url = process.env.DATABASE_URL ?? databaseUrl;
export const port = process.env['PORT'];
const { env: all } = process;
export const level = globalThis.process.env.LOG_LEVEL;
export const both = [env, all];
