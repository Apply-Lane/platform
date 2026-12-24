import { ChromePrinter } from './chrome-printer.ts';
import { log } from './log.ts';
import { createPdfServer, LIMITS } from './server.ts';

const PORT = 3002;

const printer = new ChromePrinter();
const server = createPdfServer(printer, LIMITS);
server.listen(PORT, () => log('log', 'Servicio pdf listo', { port: PORT, ...LIMITS }));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    server.close();
    await printer.close();
    process.exit(0);
  });
}
