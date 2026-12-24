import { install } from '@puppeteer/browsers';
import { CHROME, chromePath } from '../src/chrome.ts';

// Con --install-deps instala también las librerías del sistema: necesita root y apt.
await install({ ...CHROME, installDeps: process.argv.includes('--install-deps') });
console.log(chromePath());
