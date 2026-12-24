export class QueueFullError extends Error {}

/** Corre hasta `concurrency` tareas a la vez; el resto espera en orden, hasta `maxQueued`. */
export class Queue {
  readonly #concurrency: number;
  readonly #maxQueued: number;
  readonly #waiting = new Set<() => void>();
  #active = 0;

  constructor(concurrency: number, maxQueued: number) {
    this.#concurrency = concurrency;
    this.#maxQueued = maxQueued;
  }

  get active(): number {
    return this.#active;
  }

  get waiting(): number {
    return this.#waiting.size;
  }

  async run<T>(task: () => Promise<T>, signal: AbortSignal): Promise<T> {
    await this.#turn(signal);
    try {
      return await task();
    } finally {
      this.#release();
    }
  }

  async #turn(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    if (this.#active < this.#concurrency) {
      this.#active++;
      return;
    }
    if (this.#waiting.size >= this.#maxQueued) throw new QueueFullError('La cola está llena');
    await new Promise<void>((resolve, reject) => {
      const start = () => {
        signal.removeEventListener('abort', leave);
        resolve();
      };
      const leave = () => {
        this.#waiting.delete(start);
        reject(signal.reason);
      };
      this.#waiting.add(start);
      signal.addEventListener('abort', leave, { once: true });
    });
  }

  /** El lugar pasa directo al primero de la cola, sin que otro pedido se le adelante. */
  #release() {
    const [next] = this.#waiting;
    if (!next) {
      this.#active--;
      return;
    }
    this.#waiting.delete(next);
    next();
  }
}
