// PROTOTYPE (spike S5, #11): shape of a test with the fake provider (P08).
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Test } from '@nestjs/testing';
import { AppModule, fixtureCv } from './app.js';
import { MatchRequirements } from './analysis/match-requirements.js';
import { ExtractJobPosting } from './job-posting/extract-job-posting.js';
import { FakeLlmClient, LlmClient, LlmError } from './llm/index.js';

async function appWith(fake: FakeLlmClient) {
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(LlmClient).useValue(fake).compile();
  return module;
}

test('extraction returns what the provider returns, without knowing which provider it is', async () => {
  const fake = new FakeLlmClient().reply('job-posting.extract', { company: 'Kavak', role: 'Senior Software Engineer', publishedAt: null });
  const app = await appWith(fake);
  const result = await app.get(ExtractJobPosting).run('texto de la oferta', '2026-12-02');
  assert.deepEqual({ ...result.value }, { company: 'Kavak', role: 'Senior Software Engineer', publishedAt: null });
  assert.equal(fake.calls.length, 1);
});

test('a canned reply that breaks the schema fails like a real invalid output', async () => {
  const fake = new FakeLlmClient().reply('job-posting.extract', { company: 'Kavak', role: 'x', publishedAt: '2 de diciembre' });
  const app = await appWith(fake);
  await assert.rejects(app.get(ExtractJobPosting).run('x', '2026-12-02'), (error: LlmError) => error.code === 'invalid_output');
});

test('analysis maps short refs back to CV element ids and rejects invented refs', async () => {
  const cv = fixtureCv('es');
  const fake = new FakeLlmClient().reply(
    'analysis.requirements',
    { requirements: [{ text: 'C#', kind: 'basic', coveredBy: ['e2'], evidence: 'Puesto actual con C#.' }] },
    { requirements: [{ text: 'Go', kind: 'basic', coveredBy: ['e999'], evidence: 'x' }] },
  );
  const app = await appWith(fake);
  const ok = await app.get(MatchRequirements).run(cv, 'oferta');
  assert.equal(ok.value.requirements[0].coveredBy[0], cv.experience[0].id);
  await assert.rejects(app.get(MatchRequirements).run(cv, 'oferta'), (error: LlmError) => error.code === 'invalid_output');
});

test('provider errors reach the caller as the single error type', async () => {
  const fake = new FakeLlmClient().reply('job-posting.extract', new LlmError('rate_limited', { retryAfterSeconds: 30 }));
  const app = await appWith(fake);
  await assert.rejects(app.get(ExtractJobPosting).run('x', '2026-12-02'), (error: LlmError) => error.code === 'rate_limited' && error.retryable);
});
