import puppeteer, { type Browser, type BrowserContext, type HTTPRequest } from 'puppeteer-core';
import { chromePath } from './chrome.ts';
import { log } from './log.ts';
import type { Printer } from './server.ts';
import { untilAborted } from './until-aborted.ts';

const CHROME_ARGS = [
  // El sandbox de Chrome exige permisos que el contenedor no tiene (ADR-0007, decisión 3).
  '--no-sandbox',
  // Con hinting, Linux cambia el ancho de las letras y los cortes de línea no coinciden con la vista previa.
  '--font-render-hinting=none',
  // Un `<link rel="prefetch">` sale a la red sin pasar por la intercepción de pedidos.
  '--host-resolver-rules=MAP * ~NOTFOUND',
];

/** Nunca se resuelve: a este pedido lo contesta `printWith` con el HTML. */
const DOCUMENT_URL = 'http://document.invalid/';
/** `sandbox` apaga el meta refresh, que cambiaría el documento a mitad de la impresión. */
const DOCUMENT_HEADERS = { 'content-security-policy': 'sandbox' };

const LAUNCH_TIMEOUT_MS = 10_000;
/** Lo que se espera a que Chrome cierre algo por las buenas antes de matarlo. */
const CLOSE_GRACE_MS = 2000;
const CHECK_TIMEOUT_MS = 3000;

/** Mantiene un Chrome vivo y abre un contexto por pedido. Si Chrome se cae, el próximo uso lanza otro. */
export class ChromePrinter implements Printer {
  #browser: Promise<Browser> | undefined;

  async print(html: string, signal: AbortSignal): Promise<Uint8Array> {
    const browser = await this.#connect();
    try {
      return await printWith(browser, html, signal);
    } catch (error) {
      if (signal.aborted || browser.connected) throw error;
      log('warn', 'Chrome se cayó mientras imprimía: se reintenta con uno nuevo');
      return printWith(await this.#connect(), html, signal);
    }
  }

  /** Abre un contexto: `browser.version()` queda guardada y contesta aunque Chrome esté colgado. */
  async check(): Promise<void> {
    const open = this.#connect().then(async (browser) => (await browser.createBrowserContext()).close());
    await untilAborted(open, AbortSignal.timeout(CHECK_TIMEOUT_MS));
  }

  async close(): Promise<void> {
    const browser = await this.#browser?.catch(() => undefined);
    if (!browser) return;
    const timer = setTimeout(() => kill(browser), CLOSE_GRACE_MS);
    await browser.close().catch(() => {});
    clearTimeout(timer);
  }

  #connect(): Promise<Browser> {
    this.#browser ??= this.#launch().catch((error: unknown) => {
      this.#browser = undefined;
      throw error;
    });
    return this.#browser;
  }

  async #launch(): Promise<Browser> {
    const browser = await puppeteer.launch({
      executablePath: chromePath(),
      headless: 'shell',
      args: CHROME_ARGS,
      // Por un pipe: Chrome no abre un puerto de depuración.
      pipe: true,
      timeout: LAUNCH_TIMEOUT_MS,
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
    });
    browser.once('disconnected', () => {
      this.#browser = undefined;
    });
    log('log', 'Chrome listo', { version: await browser.version() });
    return browser;
  }
}

async function printWith(browser: Browser, html: string, signal: AbortSignal): Promise<Uint8Array> {
  let context: BrowserContext | undefined;
  let killTimer: NodeJS.Timeout | undefined;
  const stop = () => {
    void context?.close().catch(() => {});
    // Con Chrome colgado ninguna llamada vuelve. Al matarlo fallan todas, y el lugar en la cola se libera.
    killTimer = setTimeout(() => kill(browser), CLOSE_GRACE_MS);
  };
  signal.throwIfAborted();
  signal.addEventListener('abort', stop, { once: true });
  try {
    context = await browser.createBrowserContext();
    signal.throwIfAborted();
    const page = await context.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    let served = false;
    page.on('request', (request) => {
      if (served || request.url() !== DOCUMENT_URL) return allowOnlyEmbedded(request);
      served = true;
      void request
        .respond({ contentType: 'text/html; charset=utf-8', headers: DOCUMENT_HEADERS, body: html })
        .catch(() => {});
    });
    // Sin los topes propios de Puppeteer: el máximo por pedido lo pone `signal`.
    await page.goto(DOCUMENT_URL, { waitUntil: 'load', timeout: 0 });
    return await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
      outline: true,
      timeout: 0,
    });
  } finally {
    await context?.close().catch(() => {});
    signal.removeEventListener('abort', stop);
    clearTimeout(killTimer);
  }
}

function allowOnlyEmbedded(request: HTTPRequest) {
  // `aborted` deja el documento como está; con `blockedbyclient`, Chrome puede cambiarlo por una página de error.
  void (request.url().startsWith('data:') ? request.continue() : request.abort('aborted')).catch(() => {});
}

function kill(browser: Browser) {
  log('warn', 'Chrome no responde: se lo mata');
  browser.process()?.kill('SIGKILL');
}
