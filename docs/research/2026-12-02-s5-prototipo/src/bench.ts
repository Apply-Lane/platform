// PROTOTYPE (spike S5, #11): runs the comparison table. Only the settings change between models; the calling code does not.
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { AppModule, fixtureCv } from './app.js';
import { MatchRequirements } from './analysis/match-requirements.js';
import { ExtractJobPosting } from './job-posting/extract-job-posting.js';
import { LlmError, LlmSettingsStore, type LlmSettings } from './llm/index.js';

const PRICES: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
  'gpt-6.2-sol': [2, 10],
  'gpt-6-luna': [0.1, 0.5],
};
const BUDGET_USD = Number(process.env.BUDGET_USD ?? 25);

const OFFERS_DIR = process.env.OFFERS_DIR ?? '/offers';
const RESULTS = process.env.RESULTS ?? '/results/results.jsonl';
const models = (process.env.MODELS ?? 'anthropic:claude-haiku-5-5').split(',');
const tasks = (process.env.TASKS ?? 'extract,analysis').split(',');
const runs = Number(process.env.RUNS ?? 1);
const only = process.env.OFFERS?.split(',');
const today = process.env.TODAY ?? '2026-12-02';

const norm = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9#+]+/g, ' ').trim();
const same = (a: string | null, b: string | null) => (a === null || b === null ? a === b : norm(a) === norm(b) || norm(a).includes(norm(b)) || norm(b).includes(norm(a)));

function spent() {
  if (!existsSync(RESULTS)) return 0;
  return readFileSync(RESULTS, 'utf8').split('\n').filter(Boolean).reduce((sum, line) => sum + (JSON.parse(line).costUsd ?? 0), 0);
}

function cost(model: string, usage?: { inputTokens: number; outputTokens: number }) {
  const price = PRICES[model];
  if (!price || !usage) return 0;
  return (usage.inputTokens * price[0] + usage.outputTokens * price[1]) / 1e6;
}

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['warn', 'error'] });
const store = app.get(LlmSettingsStore);
const extract = app.get(ExtractJobPosting);
const match = app.get(MatchRequirements);
const offers = readdirSync(OFFERS_DIR)
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => JSON.parse(readFileSync(`${OFFERS_DIR}/${file}`, 'utf8')))
  .filter((offer) => !only || only.includes(offer.id));

for (let run = 1; run <= runs; run++) {
  for (const spec of models) {
    const [provider, model] = spec.split(':', 2) as [LlmSettings['provider'], string];
    const apiKey = provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY : provider === 'openai' ? process.env.OPENAI_API_KEY : undefined;
    store.set({ provider, model: spec.slice(provider.length + 1), apiKey, baseUrl: provider === 'ollama' ? process.env.OLLAMA_URL : undefined });
    for (const offer of offers) {
      for (const task of tasks) {
        if (spent() > BUDGET_USD) {
          console.error(`budget of US$${BUDGET_USD} reached, stopping`);
          process.exit(2);
        }
        const row: Record<string, unknown> = { at: new Date().toISOString(), run, provider, model, task, offer: offer.id, lang: offer.lang };
        try {
          if (task === 'extract') {
            const result = await extract.run(offer.text, today);
            const v = result.value;
            Object.assign(row, {
              ok: true,
              attempts: result.attempts,
              invalid: result.invalidAttempts,
              durationMs: result.durationMs,
              loadMs: result.loadMs,
              ...result.usage,
              costUsd: cost(model, result.usage),
              companyOk: same(v.company, offer.company),
              roleOk: same(v.role, offer.role),
              dateOk: v.publishedAt === offer.expectedDate,
              got: v,
            });
          } else {
            const result = await match.run(fixtureCv(offer.lang), offer.text);
            const reqs = result.value.requirements;
            Object.assign(row, {
              ok: true,
              attempts: result.attempts,
              invalid: result.invalidAttempts,
              durationMs: result.durationMs,
              loadMs: result.loadMs,
              ...result.usage,
              costUsd: cost(model, result.usage),
              requirements: reqs.length,
              basic: reqs.filter((r) => r.kind === 'basic').length,
              covered: reqs.filter((r) => r.coveredBy.length > 0).length,
              refsCited: reqs.reduce((n, r) => n + r.coveredBy.length, 0),
              got: reqs.map((r) => ({ text: r.text, kind: r.kind, n: r.coveredBy.length })),
            });
          }
        } catch (error) {
          const e = error as LlmError & { usage?: { inputTokens: number; outputTokens: number }; durationMs?: number };
          Object.assign(row, {
            ok: false,
            code: e instanceof LlmError ? e.code : 'crash',
            detail: e instanceof LlmError ? e.detail.providerType : String(error).slice(0, 300),
            durationMs: e.durationMs,
            ...e.usage,
            costUsd: cost(model, e.usage),
          });
        }
        appendFileSync(RESULTS, JSON.stringify(row) + '\n');
        console.log(`${run} ${spec} ${offer.id} ${task} ok=${row.ok} ${row.durationMs}ms in=${row.inputTokens} out=${row.outputTokens} $${(row.costUsd as number)?.toFixed(4)} ${row.code ?? ''}`);
      }
    }
  }
}
await app.close();
