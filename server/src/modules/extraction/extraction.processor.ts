import { EXTRACTION_ERROR_MESSAGES } from './extraction.messages.js';
import {
  ExtractionTask,
  type ExtractionErrorCode,
  type ExtractionStage,
  type IExtractionTask,
} from './extraction.model.js';
import { extractedJobDataSchema, hasUsefulContent, type ExtractedJobData } from './extraction.data.js';
import { extractFromHtml, looksLikeAccessBarrier } from './extractors.js';
import { mergeAiFields, type GeminiExtractor } from './gemini.client.js';
import type { RobotsDecision } from './robots.service.js';
import { checkUrl } from './url-guard.js';

/*
 * BOUNDARY (docs/DECISIONS.md J3): this file runs in the worker process. It may touch MongoDB
 * only through ExtractionTask, and only the lifecycle fields in TaskUpdate below. It must never
 * import or use Job or Application: a Job is created only when the user confirms a draft.
 * ESLint enforces the imports; extraction.processor.test.ts asserts that no Job appears.
 */

/** What opening a page produced. Redirects have already been followed. */
export interface FetchedPage {
  html: string;
  finalUrl: string;
  /** Final HTTP status of the main document. */
  status: number;
}

/** Thrown by a page fetcher. `transient` faults (a crashed browser) are worth one more attempt. */
export class PageFetchError extends Error {
  constructor(
    public readonly code: ExtractionErrorCode,
    public readonly transient = false,
  ) {
    super(code);
    this.name = 'PageFetchError';
  }
}

export interface PageFetcher {
  /**
   * Opens the page and returns its HTML. `authorize` must be called for the first URL and every
   * main-frame redirect before the browser requests it; a non-null answer is the task error to
   * fail with, and the request must not be made.
   */
  fetch(url: string, authorize: (url: string) => Promise<ExtractionErrorCode | null>): Promise<FetchedPage>;
}

export interface ProcessorDeps {
  robots: { check(url: string): Promise<RobotsDecision> };
  fetcher: PageFetcher;
  /** Null when AI is not configured. */
  ai: GeminiExtractor | null;
  extraRestrictedDomains: readonly string[];
  /** Widens the allowed ports. Tests only (a local fixture server); production leaves it unset. */
  allowedPorts?: ReadonlySet<string>;
  now?: () => Date;
  /** Receives task id, stage and host only: never URLs with queries, page text or secrets. */
  log?: (event: { taskId: string; stage: string; host?: string; outcome?: string }) => void;
}

export interface ProcessOptions {
  /** 1-based BullMQ attempt number, and how many attempts it will make in total. */
  attempt: number;
  maxAttempts: number;
}

/** The only task fields a worker may write. userId, jobId and expiresAt are never among them. */
type TaskUpdate = Partial<
  Pick<IExtractionTask, 'status' | 'stage' | 'finalUrl' | 'extractedData' | 'errorCode' | 'errorMessage'>
>;

class TaskFailure extends Error {
  constructor(public readonly code: ExtractionErrorCode) {
    super(code);
  }
}

const AI_NEEDED_FIELDS = ['title', 'company'] as const;
const ACCESS_DENIED_STATUSES = new Set([401, 403, 429, 999]);

function robotsFailureCode(decision: RobotsDecision): ExtractionErrorCode | null {
  if (decision.allowed) {
    return null;
  }
  return decision.reason === 'URL_NOT_ALLOWED' ? 'URL_BLOCKED' : 'SITE_RESTRICTED';
}

export async function processExtractionTask(
  taskId: string,
  deps: ProcessorDeps,
  options: ProcessOptions = { attempt: 1, maxAttempts: 1 },
): Promise<void> {
  const now = deps.now ?? (() => new Date());
  const log = deps.log ?? (() => undefined);

  /** Writes only while the task is still PROCESSING, so a finished task is never overwritten. */
  async function update(fields: TaskUpdate): Promise<boolean> {
    const result = await ExtractionTask.updateOne({ _id: taskId, status: 'PROCESSING' }, { $set: fields });
    return result.modifiedCount > 0;
  }
  const stage = (next: ExtractionStage, host?: string): Promise<boolean> => {
    log({ taskId, stage: next, host });
    return update({ stage: next });
  };
  const fail = (code: ExtractionErrorCode, finalUrl?: string): Promise<boolean> => {
    log({ taskId, stage: 'FAILED', outcome: code });
    return update({
      status: 'FAILED',
      stage: 'FAILED',
      errorCode: code,
      errorMessage: EXTRACTION_ERROR_MESSAGES[code],
      ...(finalUrl && { finalUrl }),
    });
  };

  // Claim. An expired, finished or unknown task is skipped: a duplicate delivery does nothing.
  const task = await ExtractionTask.findOneAndUpdate(
    { _id: taskId, status: { $in: ['QUEUED', 'PROCESSING'] }, expiresAt: { $gt: now() } },
    { $set: { status: 'PROCESSING' } },
    { returnDocument: 'after' },
  ).lean<IExtractionTask>();
  if (!task) {
    return;
  }

  const authorize = async (url: string): Promise<ExtractionErrorCode | null> => {
    const check = checkUrl(url, {
      extraRestrictedDomains: deps.extraRestrictedDomains,
      allowedPorts: deps.allowedPorts,
    });
    if (!check.ok) {
      return check.reason === 'SITE_RESTRICTED' ? 'SITE_RESTRICTED' : 'URL_BLOCKED';
    }
    return robotsFailureCode(await deps.robots.check(url));
  };

  try {
    const first = await authorize(task.sourceUrl);
    if (first) {
      throw new TaskFailure(first);
    }
    await stage('URL_VALIDATED', new URL(task.sourceUrl).hostname);

    await stage('OPENING_PAGE');
    const page = await deps.fetcher.fetch(task.sourceUrl, authorize);

    // The page may have redirected somewhere that is not allowed; check where it ended up.
    const landed = await authorize(page.finalUrl);
    if (landed) {
      throw new TaskFailure(landed);
    }
    if (ACCESS_DENIED_STATUSES.has(page.status)) {
      throw new TaskFailure('ACCESS_RESTRICTED');
    }
    if (page.status < 200 || page.status >= 300) {
      throw new TaskFailure('NAVIGATION_FAILED');
    }

    await stage('EXTRACTING_METADATA');
    const extraction = extractFromHtml(page.html);
    if (looksLikeAccessBarrier(page.html, extraction.hasJobPosting)) {
      throw new TaskFailure('ACCESS_RESTRICTED');
    }

    await stage('NORMALIZING');
    let data: ExtractedJobData = extraction.data;
    const needsAi = AI_NEEDED_FIELDS.some((field) => data[field] === null);
    if (deps.ai && needsAi && extraction.pageText !== '') {
      const answer = await deps.ai.extract(extraction.pageText);
      if (answer) {
        data = mergeAiFields(data, answer.fields, answer.model);
      }
    }

    const validated = extractedJobDataSchema.parse(data);
    if (!hasUsefulContent(validated)) {
      throw new TaskFailure('NOTHING_EXTRACTED');
    }
    log({ taskId, stage: 'COMPLETED', outcome: validated.usedAi ? 'ai' : 'page' });
    await update({
      status: 'COMPLETED',
      stage: 'COMPLETED',
      finalUrl: page.finalUrl,
      extractedData: validated,
      errorCode: null,
      errorMessage: null,
    });
  } catch (error) {
    await handleFailure(error, options, fail);
  }
}

/**
 * Deterministic failures end the task. Anything else (a crashed browser, a bug) is rethrown so
 * BullMQ retries it, until the last attempt, which ends the task as WORKER_ERROR instead of
 * leaving it stuck. The raw error is never stored.
 */
async function handleFailure(
  error: unknown,
  options: ProcessOptions,
  fail: (code: ExtractionErrorCode) => Promise<boolean>,
): Promise<void> {
  if (error instanceof TaskFailure) {
    await fail(error.code);
    return;
  }
  const lastAttempt = options.attempt >= options.maxAttempts;
  if (error instanceof PageFetchError) {
    if (!error.transient || lastAttempt) {
      await fail(error.code);
      return;
    }
    throw error;
  }
  if (lastAttempt) {
    await fail('WORKER_ERROR');
    return;
  }
  throw error;
}
