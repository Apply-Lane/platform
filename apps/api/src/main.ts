import { createApp } from './app.js';

const app = await createApp();
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT ?? 3001), '0.0.0.0');
