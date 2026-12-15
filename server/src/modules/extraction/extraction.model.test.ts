import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import {
  EXTRACTION_ERROR_CODES,
  EXTRACTION_STAGES,
  EXTRACTION_STATUSES,
  EXTRACTION_TASK_TTL_MS,
  ExtractionTask,
} from './extraction.model.js';

function base(): { userId: mongoose.Types.ObjectId; sourceUrl: string } {
  return { userId: new mongoose.Types.ObjectId(), sourceUrl: 'https://example.com/jobs/1' };
}

beforeAll(async () => {
  await startTestDatabase();
  await ExtractionTask.init();
});
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

describe('ExtractionTask model', () => {
  it('starts QUEUED with no result, error, final URL or job', async () => {
    const task = await ExtractionTask.create(base());

    expect(task.status).toBe('QUEUED');
    expect(task.stage).toBe('QUEUED');
    expect(task.extractedData).toBeNull();
    expect(task.finalUrl).toBeNull();
    expect(task.errorCode).toBeNull();
    expect(task.errorMessage).toBeNull();
    expect(task.jobId).toBeNull();
    expect(task.createdAt).toBeInstanceOf(Date);
  });

  it.each(['userId', 'sourceUrl'] as const)('requires %s', async (field) => {
    const data: Record<string, unknown> = { ...base() };
    delete data[field];

    await expect(ExtractionTask.create(data)).rejects.toThrow(/validation failed/i);
  });

  it('trims the source URL', async () => {
    const task = await ExtractionTask.create({ ...base(), sourceUrl: '  https://example.com/a  ' });

    expect(task.sourceUrl).toBe('https://example.com/a');
  });

  it('always sets expiresAt, 24 hours after creation by default', async () => {
    const before = Date.now();
    const task = await ExtractionTask.create(base());

    expect(EXTRACTION_TASK_TTL_MS).toBe(24 * 60 * 60 * 1000);
    expect(task.expiresAt.getTime()).toBeGreaterThanOrEqual(before + EXTRACTION_TASK_TTL_MS);
    expect(task.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + EXTRACTION_TASK_TTL_MS);
  });

  it('refuses a null expiresAt, so an application-level expiry check can never be skipped', async () => {
    const data: Record<string, unknown> = { ...base(), expiresAt: null };

    await expect(ExtractionTask.create(data)).rejects.toThrow(/validation failed/i);
  });

  it('exposes exactly the documented statuses and stages', () => {
    expect([...EXTRACTION_STATUSES]).toEqual(['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED']);
    expect([...EXTRACTION_STAGES]).toEqual([
      'QUEUED',
      'URL_VALIDATED',
      'OPENING_PAGE',
      'EXTRACTING_METADATA',
      'NORMALIZING',
      'COMPLETED',
      'FAILED',
    ]);
  });

  it.each(EXTRACTION_STATUSES)('accepts status %s', async (status) => {
    const task = await ExtractionTask.create({ ...base(), status });
    expect(task.status).toBe(status);
  });

  it.each(EXTRACTION_STAGES)('accepts stage %s', async (stage) => {
    const task = await ExtractionTask.create({ ...base(), stage });
    expect(task.stage).toBe(stage);
  });

  it.each(EXTRACTION_ERROR_CODES)('accepts error code %s', async (errorCode) => {
    const task = await ExtractionTask.create({ ...base(), status: 'FAILED', errorCode });
    expect(task.errorCode).toBe(errorCode);
  });

  it.each([
    ['status', 'DONE'],
    ['stage', 'HALFWAY'],
    ['errorCode', 'SOMETHING_ELSE'],
  ])('rejects an unknown %s', async (field, value) => {
    const data: Record<string, unknown> = { ...base(), [field]: value };

    await expect(ExtractionTask.create(data)).rejects.toThrow(/validation failed/i);
  });

  it('stores an extracted result with missing values left as null', async () => {
    const extractedData = { title: 'Backend Engineer', company: null, skills: [], usedAi: false };
    const task = await ExtractionTask.create({ ...base(), status: 'COMPLETED', extractedData });

    const reloaded = await ExtractionTask.findById(task.id).lean();
    expect(reloaded?.extractedData).toEqual(extractedData);
  });

  it('links to a job only when one is set', async () => {
    const jobId = new mongoose.Types.ObjectId();
    const task = await ExtractionTask.create({ ...base(), jobId });

    expect(task.jobId?.toString()).toBe(jobId.toString());
  });

  it('builds the cleanup TTL index on expiresAt and the per-user list index', async () => {
    const indexes = await ExtractionTask.collection.indexes();
    const ttl = indexes.find((index) => JSON.stringify(index.key) === '{"expiresAt":1}');
    const keys = indexes.map((index) => JSON.stringify(index.key));

    expect(ttl?.expireAfterSeconds).toBe(0);
    expect(keys).toContain(JSON.stringify({ userId: 1, createdAt: -1 }));
  });
});
