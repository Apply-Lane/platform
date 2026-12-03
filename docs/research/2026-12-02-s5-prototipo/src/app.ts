// PROTOTYPE (spike S5, #11): throwaway, not product code.
import { Body, Controller, Delete, Get, HttpException, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { MatchRequirements } from './analysis/match-requirements.js';
import { ExtractJobPosting } from './job-posting/extract-job-posting.js';
import { LlmClient, LlmError, LlmModule, LlmSettingsStore, type LlmSettings } from './llm/index.js';

export function settingsFromEnv(): LlmSettings | null {
  const provider = process.env.LLM_PROVIDER as LlmSettings['provider'] | undefined;
  if (!provider) return null;
  const apiKey = provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY : provider === 'openai' ? process.env.OPENAI_API_KEY : undefined;
  return { provider, model: process.env.LLM_MODEL ?? '', apiKey, baseUrl: process.env.LLM_BASE_URL || undefined };
}

export const fixtureCv = (lang: string) => JSON.parse(readFileSync(new URL(`../fixtures/cv-${lang}.json`, import.meta.url), 'utf8'));

type Job = { status: 'running' | 'done' | 'failed' | 'cancelled'; startedAt: string; result?: unknown; error?: unknown; controller: AbortController };

@Controller()
class PrototypeController {
  private readonly jobs = new Map<string, Job>();

  constructor(
    private readonly store: LlmSettingsStore,
    private readonly llm: LlmClient,
    private readonly extract: ExtractJobPosting,
    private readonly match: MatchRequirements,
  ) {}

  @Put('llm/settings')
  putSettings(@Body() body: LlmSettings) {
    this.store.set(body);
    return this.store.masked();
  }

  @Post('llm/check')
  check(@Body() body: LlmSettings) {
    return this.llm.check(body);
  }

  @Post('job-postings/extract')
  async extractPosting(@Body() body: { text: string }) {
    try {
      return await this.extract.run(body.text, new Date().toISOString().slice(0, 10));
    } catch (error) {
      throw asHttp(error);
    }
  }

  @Post('analyses')
  startAnalysis(@Body() body: { posting: string; cv: 'es' | 'en' }) {
    const id = randomUUID();
    const job: Job = { status: 'running', startedAt: new Date().toISOString(), controller: new AbortController() };
    this.jobs.set(id, job);
    this.match
      .run(fixtureCv(body.cv), body.posting, job.controller.signal)
      .then((result) => Object.assign(job, { status: 'done', result }))
      .catch((error) => Object.assign(job, { status: error instanceof LlmError && error.code === 'cancelled' ? 'cancelled' : 'failed', error: error instanceof LlmError ? error.view() : String(error) }));
    return { id, status: job.status };
  }

  @Get('analyses/:id')
  getAnalysis(@Param('id') id: string) {
    const job = this.jobs.get(id);
    if (!job) throw new NotFoundException();
    const { controller, ...view } = job;
    return { id, ...view };
  }

  @Delete('analyses/:id')
  cancelAnalysis(@Param('id') id: string) {
    this.jobs.get(id)?.controller.abort();
    return { id };
  }
}

function asHttp(error: unknown) {
  if (!(error instanceof LlmError)) return error;
  const status = error.code === 'not_configured' ? 409 : error.code === 'invalid_output' || error.code === 'refused' ? 422 : 502;
  return new HttpException(error.view(), status);
}

@Module({
  imports: [LlmModule],
  controllers: [PrototypeController],
  providers: [ExtractJobPosting, MatchRequirements],
})
export class AppModule {}
