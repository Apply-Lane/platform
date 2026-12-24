import { ConfigError, loadConfig } from './config/index.js';
import { runSeed, SeedError } from './seed-command.js';

try {
  console.log(await runSeed(process.argv.slice(2), loadConfig()));
} catch (error) {
  console.error(error instanceof SeedError || error instanceof ConfigError ? error.message : error);
  process.exitCode = 1;
}
