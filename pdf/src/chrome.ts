import { Browser, computeExecutablePath } from '@puppeteer/browsers';
import { homedir } from 'node:os';
import path from 'node:path';
import { PUPPETEER_REVISIONS } from 'puppeteer-core/internal/revisions.js';

/** La versión de Chrome que fija Puppeteer: sube con él. */
export const CHROME = {
  browser: Browser.CHROMEHEADLESSSHELL,
  buildId: PUPPETEER_REVISIONS['chrome-headless-shell'],
  cacheDir: process.env.PUPPETEER_CACHE_DIR ?? path.join(homedir(), '.cache', 'puppeteer'),
};

export const chromePath = () => computeExecutablePath(CHROME);
