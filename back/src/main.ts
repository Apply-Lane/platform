import { createApp } from './app.js';

const app = await createApp();
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT ?? 3001), '0.0.0.0');

// [PRUEBA #56] cambio solo en back/.
