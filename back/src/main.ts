import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config/index.js';
import { JsonLogger } from './logging/index.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  new JsonLogger('log').fatal(error.message, { variables: error.variables }, 'Config');
  process.exit(1);
}

const app = await createApp(undefined, config);
app.enableShutdownHooks();
await app.listen(config.port, '0.0.0.0');
