import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import { Application } from '../applications/application.model.js';
import { Job } from '../jobs/job.model.js';
import { extractedJobDataSchema } from './extraction.data.js';
import { ExtractionTask, type ExtractionErrorCode } from './extraction.model.js';
import {
  PageFetchError,
  processExtractionTask,
  type FetchedPage,
  type PageFetcher,
  type ProcessorDeps,
} from './extraction.processor.js';
import type { AiOutput } from './gemini.client.js';
import type { RobotsDecision } from './robots.service.js';

const URL_OK = 'https://careers.example.com/jobs/42';

const posting = {
  '@context': 'https://schema.org',
  '@type': 'JobPosting',
  title: 'Backend Engineer',
  description: '<p>Build APIs for payments.</p>',
  hiringOrganization: { name: 'Acme Corp' },
};
const LONG = 'We build reliable payment systems and need someone who enjoys owning services. '.repeat(3);

function html(body: string, head = ''): string {
  return `<!doctype html><html><head><title>Careers</title>${head}</head><body>${body}</body></html>`;
}
const jobPage = html('<main><h1>Backend Engineer</h1></main>', `<script type="application/ld+json">${JSON.stringify(posting)}</script>`);
const bareJobPage = html(`<main><h1>Platform Engineer</h1><p>${LONG}</p></main>`);

const aiFields: AiOutput = {
  title: null,
  company: 'Acme Corp',
  location: null,
  employmentType: null,
  experience: null,
  salary: null,
  internshipDuration: null,
  skills: [],
  closingDate: null,
};

interface Rig {
  deps: ProcessorDeps;
  fetched: string[];
  authorized: string[];
  robotsCalls: string[];
  events: { stage: string; outcome?: string; host?: string }[];
  ai: { extract: ReturnType<typeof vi.fn> };
}

function rig(overrides: {
  page?: FetchedPage | (() => FetchedPage | Promise<FetchedPage>);
  fetchError?: Error;
  robots?: (url: string) => RobotsDecision;
  aiResult?: { fields: AiOutput; model: string } | null;
  withAi?: boolean;
  hops?: string[];
} = {}): Rig {
  const fetched: string[] = [];
  const authorized: string[] = [];
  const robotsCalls: string[] = [];
  const events: Rig['events'] = [];
  const ai = { extract: vi.fn(() => Promise.resolve(overrides.aiResult ?? null)) };

  const fetcher: PageFetcher = {
    fetch: async (url, authorize) => {
      fetched.push(url);
      for (const hop of [url, ...(overrides.hops ?? [])]) {
        authorized.push(hop);
        const refusal = await authorize(hop);
        if (refusal) {
          throw new PageFetchError(refusal);
        }
      }
      if (overrides.fetchError) {
        throw overrides.fetchError;
      }
      const page = overrides.page ?? { html: jobPage, finalUrl: url, status: 200 };
      return typeof page === 'function' ? page() : page;
    },
  };
  const deps: ProcessorDeps = {
    fetcher,
    robots: {
      check: (url) => {
        robotsCalls.push(url);
        return Promise.resolve(overrides.robots ? overrides.robots(url) : { allowed: true });
      },
    },
    ai: overrides.withAi === false ? null : (ai),
    extraRestrictedDomains: [],
    log: (event) => events.push(event),
  };
  return { deps, fetched, authorized, robotsCalls, events, ai };
}

async function newTask(sourceUrl: string = URL_OK): Promise<string> {
  const task = await ExtractionTask.create({ userId: new mongoose.Types.ObjectId(), sourceUrl });
  return task.id;
}

async function stored(taskId: string) {
  const task = await ExtractionTask.findById(taskId).lean();
  if (!task) {
    throw new Error('task missing');
  }
  return task;
}

beforeAll(async () => {
  await startTestDatabase();
  await Promise.all([ExtractionTask.init(), Job.init(), Application.init()]);
});
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

describe('a page with schema.org data', () => {
  it('completes the task with a validated draft and the final URL', async () => {
    const id = await newTask();
    const r = rig({ page: { html: jobPage, finalUrl: 'https://careers.example.com/jobs/42?ref=x', status: 200 } });

    await processExtractionTask(id, r.deps);

    const task = await stored(id);
    expect(task).toMatchObject({
      status: 'COMPLETED',
      stage: 'COMPLETED',
      finalUrl: 'https://careers.example.com/jobs/42?ref=x',
      errorCode: null,
      errorMessage: null,
    });
    expect(extractedJobDataSchema.safeParse(task.extractedData).success).toBe(true);
    expect(task.extractedData).toMatchObject({ title: 'Backend Engineer', company: 'Acme Corp', usedAi: false });
  });

  it('walks the stages in order and logs only the stage and host', async () => {
    const id = await newTask();
    const r = rig();

    await processExtractionTask(id, r.deps);

    expect(r.events.map((event) => event.stage)).toEqual([
      'URL_VALIDATED',
      'OPENING_PAGE',
      'EXTRACTING_METADATA',
      'NORMALIZING',
      'COMPLETED',
    ]);
    expect(JSON.stringify(r.events)).not.toContain('/jobs/42');
    expect(r.events[0]?.host).toBe('careers.example.com');
  });

  it('does not call the language model when the page already gave a title and company', async () => {
    const id = await newTask();
    const r = rig({ aiResult: { fields: aiFields, model: 'm' } });

    await processExtractionTask(id, r.deps);

    expect(r.ai.extract).not.toHaveBeenCalled();
  });
});

describe('boundary: the worker never creates or reads Jobs', () => {
  it('leaves the jobs and applications collections empty and the task owner unchanged', async () => {
    const id = await newTask();
    const before = await stored(id);

    await processExtractionTask(id, rig().deps);

    expect(await Job.countDocuments()).toBe(0);
    expect(await Application.countDocuments()).toBe(0);
    const after = await stored(id);
    expect(after.userId).toEqual(before.userId);
    expect(after.jobId).toBeNull();
    expect(after.expiresAt).toEqual(before.expiresAt);
  });

  it('does not import the jobs or applications modules', () => {
    const files = ['extraction.processor.ts', 'extractors.ts', 'gemini.client.ts', 'gemini.transport.ts', 'extraction.data.ts'];
    for (const file of files) {
      const source = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
      const imports = source.split('\n').filter((line) => /^\s*(import|export)\b.*from\s/.test(line));
      expect(imports.filter((line) => /modules\/(jobs|applications)|\.\.\/(jobs|applications)\//.test(line)), file).toEqual([]);
    }
  });
});

describe('restricted sites and robots.txt', () => {
  it.each(['https://www.linkedin.com/jobs/view/4500977840/', 'https://lnkd.in/abc'])(
    'fails %s as SITE_RESTRICTED before robots.txt or any page request',
    async (url) => {
      const id = await newTask(url);
      const r = rig();

      await processExtractionTask(id, r.deps);

      expect(await stored(id)).toMatchObject({ status: 'FAILED', errorCode: 'SITE_RESTRICTED' });
      expect(r.robotsCalls).toEqual([]);
      expect(r.fetched).toEqual([]);
    },
  );

  it('also honours domains added through configuration', async () => {
    const id = await newTask('https://jobs.blocked.example/1');
    const r = rig();

    await processExtractionTask(id, { ...r.deps, extraRestrictedDomains: ['blocked.example'] });

    expect(await stored(id)).toMatchObject({ errorCode: 'SITE_RESTRICTED' });
    expect(r.fetched).toEqual([]);
  });

  it.each([
    ['RESTRICTED_SITE', 'SITE_RESTRICTED'],
    ['DISALLOWED_BY_ROBOTS', 'SITE_RESTRICTED'],
    ['UNVERIFIABLE', 'SITE_RESTRICTED'],
    ['URL_NOT_ALLOWED', 'URL_BLOCKED'],
  ] as const)('maps robots decision %s to %s and never opens the page', async (reason, code) => {
    const id = await newTask();
    const r = rig({ robots: () => ({ allowed: false, reason }) });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ status: 'FAILED', stage: 'FAILED', errorCode: code });
    expect(r.fetched).toEqual([]);
  });

  it('fails the task when a redirect hop is refused, and keeps the fixed message', async () => {
    const id = await newTask();
    const r = rig({
      hops: ['https://www.linkedin.com/jobs/view/1'],
    });

    await processExtractionTask(id, r.deps);

    const task = await stored(id);
    expect(r.authorized).toEqual([URL_OK, 'https://www.linkedin.com/jobs/view/1']);
    expect(task).toMatchObject({ status: 'FAILED', errorCode: 'SITE_RESTRICTED' });
    expect(task.errorMessage).toMatch(/manually/i);
  });

  it('fails when the page ended up on a restricted site, even if the fetcher did not notice', async () => {
    const id = await newTask();
    const r = rig({ page: { html: jobPage, finalUrl: 'https://www.linkedin.com/jobs/view/1', status: 200 } });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ status: 'FAILED', errorCode: 'SITE_RESTRICTED', extractedData: null });
  });

  it('fails when robots.txt disallows the page it was redirected to', async () => {
    const id = await newTask();
    const r = rig({
      page: { html: jobPage, finalUrl: 'https://other.example.org/private', status: 200 },
      robots: (url) => (url.includes('other.example.org') ? { allowed: false, reason: 'DISALLOWED_BY_ROBOTS' } : { allowed: true }),
    });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ errorCode: 'SITE_RESTRICTED' });
  });
});

describe('access barriers and bad pages', () => {
  it.each([401, 403, 429, 999])('HTTP %i is ACCESS_RESTRICTED, without reading the body', async (status) => {
    const id = await newTask();

    await processExtractionTask(id, rig({ page: { html: jobPage, finalUrl: URL_OK, status } }).deps);

    expect(await stored(id)).toMatchObject({ errorCode: 'ACCESS_RESTRICTED', extractedData: null });
  });

  it.each([404, 500, 301])('HTTP %i is NAVIGATION_FAILED', async (status) => {
    const id = await newTask();

    await processExtractionTask(id, rig({ page: { html: '', finalUrl: URL_OK, status } }).deps);

    expect(await stored(id)).toMatchObject({ errorCode: 'NAVIGATION_FAILED' });
  });

  it('a CAPTCHA page is ACCESS_RESTRICTED and the model is never asked', async () => {
    const id = await newTask();
    const r = rig({ page: { html: html('<div class="g-recaptcha"></div>'), finalUrl: URL_OK, status: 200 } });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ errorCode: 'ACCESS_RESTRICTED' });
    expect(r.ai.extract).not.toHaveBeenCalled();
  });

  it('a login wall is ACCESS_RESTRICTED', async () => {
    const id = await newTask();
    const page = { html: html('<form><input type="password"></form><p>Please sign in</p>'), finalUrl: URL_OK, status: 200 };

    await processExtractionTask(id, rig({ page }).deps);

    expect(await stored(id)).toMatchObject({ errorCode: 'ACCESS_RESTRICTED' });
  });

  it('an empty app shell is NOTHING_EXTRACTED', async () => {
    const id = await newTask();
    const page = { html: html('<div id="root"></div>').replace('<title>Careers</title>', ''), finalUrl: URL_OK, status: 200 };

    await processExtractionTask(id, rig({ page }).deps);

    expect(await stored(id)).toMatchObject({ errorCode: 'NOTHING_EXTRACTED', extractedData: null });
  });

  it.each(['PAGE_TIMEOUT', 'UNSUPPORTED_CONTENT', 'NAVIGATION_FAILED', 'ACCESS_RESTRICTED'] as ExtractionErrorCode[])(
    'passes the fetcher failure %s through',
    async (code) => {
      const id = await newTask();

      await processExtractionTask(id, rig({ fetchError: new PageFetchError(code) }).deps);

      expect(await stored(id)).toMatchObject({ status: 'FAILED', errorCode: code });
    },
  );

  it('always gives a fixed user message that offers manual entry', async () => {
    const id = await newTask();

    await processExtractionTask(id, rig({ fetchError: new PageFetchError('PAGE_TIMEOUT') }).deps);

    expect((await stored(id)).errorMessage).toMatch(/manually/i);
  });
});

describe('optional language model', () => {
  it('fills a missing company, marks the draft as AI-assisted, and sends page text only', async () => {
    const id = await newTask();
    const r = rig({ page: { html: bareJobPage, finalUrl: URL_OK, status: 200 }, aiResult: { fields: aiFields, model: 'primary-model' } });

    await processExtractionTask(id, r.deps);

    const task = await stored(id);
    expect(task.extractedData).toMatchObject({ title: 'Platform Engineer', company: 'Acme Corp', usedAi: true, aiModel: 'primary-model' });
    expect(r.ai.extract).toHaveBeenCalledTimes(1);
    const sent = String(r.ai.extract.mock.calls[0]?.[0]);
    expect(sent).toContain('reliable payment systems');
    expect(sent).not.toContain('careers.example.com');
  });

  it('still completes from page data when the model gives nothing', async () => {
    const id = await newTask();
    const r = rig({ page: { html: bareJobPage, finalUrl: URL_OK, status: 200 }, aiResult: null });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ status: 'COMPLETED', extractedData: { title: 'Platform Engineer', company: null, usedAi: false } });
  });

  it('works with no model configured', async () => {
    const id = await newTask();
    const r = rig({ page: { html: bareJobPage, finalUrl: URL_OK, status: 200 }, withAi: false });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ status: 'COMPLETED' });
  });
});

describe('retries and duplicate delivery', () => {
  it('rethrows an unexpected error on a non-final attempt so the queue retries, keeping the task open', async () => {
    const id = await newTask();
    const r = rig({ fetchError: new Error('boom') });

    await expect(processExtractionTask(id, r.deps, { attempt: 1, maxAttempts: 2 })).rejects.toThrow('boom');

    expect(await stored(id)).toMatchObject({ status: 'PROCESSING' });
  });

  it('ends the task as WORKER_ERROR on the final attempt, without storing the raw error', async () => {
    const id = await newTask();
    const r = rig({ fetchError: new Error('mongodb://user:hunter2@host/db leaked') });

    await processExtractionTask(id, r.deps, { attempt: 2, maxAttempts: 2 });

    const task = await stored(id);
    expect(task).toMatchObject({ status: 'FAILED', errorCode: 'WORKER_ERROR' });
    expect(JSON.stringify(task)).not.toContain('hunter2');
  });

  it('retries a transient fetch fault, then fails with its own code on the last attempt', async () => {
    const id = await newTask();
    const r = rig({ fetchError: new PageFetchError('NAVIGATION_FAILED', true) });

    await expect(processExtractionTask(id, r.deps, { attempt: 1, maxAttempts: 2 })).rejects.toThrow();
    await processExtractionTask(id, r.deps, { attempt: 2, maxAttempts: 2 });

    expect(await stored(id)).toMatchObject({ status: 'FAILED', errorCode: 'NAVIGATION_FAILED' });
  });

  it('a second attempt can finish a task the first attempt left PROCESSING', async () => {
    const id = await newTask();
    await expect(processExtractionTask(id, rig({ fetchError: new Error('x') }).deps, { attempt: 1, maxAttempts: 2 })).rejects.toThrow();

    await processExtractionTask(id, rig().deps, { attempt: 2, maxAttempts: 2 });

    expect(await stored(id)).toMatchObject({ status: 'COMPLETED' });
  });

  it.each(['COMPLETED', 'FAILED'] as const)('does nothing for a task that is already %s', async (status) => {
    const id = await newTask();
    await ExtractionTask.updateOne({ _id: id }, { $set: { status, stage: status } });
    const r = rig();

    await processExtractionTask(id, r.deps);

    expect(r.fetched).toEqual([]);
    expect((await stored(id)).status).toBe(status);
  });

  it('does not process an expired task or an unknown id', async () => {
    const id = await newTask();
    await ExtractionTask.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const r = rig();

    await processExtractionTask(id, r.deps);
    await processExtractionTask(new mongoose.Types.ObjectId().toString(), r.deps);

    expect(r.fetched).toEqual([]);
    expect((await stored(id)).status).toBe('QUEUED');
  });

  it('does not overwrite a task the API already timed out while it was running', async () => {
    const id = await newTask();
    const r = rig({
      page: async () => {
        await ExtractionTask.updateOne(
          { _id: id },
          { $set: { status: 'FAILED', stage: 'FAILED', errorCode: 'TASK_TIMEOUT', errorMessage: 'Timed out.' } },
        );
        return { html: jobPage, finalUrl: URL_OK, status: 200 };
      },
    });

    await processExtractionTask(id, r.deps);

    expect(await stored(id)).toMatchObject({ status: 'FAILED', errorCode: 'TASK_TIMEOUT', extractedData: null });
  });
});
