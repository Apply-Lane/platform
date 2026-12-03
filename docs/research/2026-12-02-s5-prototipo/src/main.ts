// PROTOTYPE (spike S5, #11): throwaway, not product code.
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule, settingsFromEnv } from './app.js';
import { LlmSettingsStore } from './llm/index.js';

const app = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });
app.get(LlmSettingsStore).set(settingsFromEnv());
await app.listen(Number(process.env.PORT ?? 3101), '0.0.0.0');
