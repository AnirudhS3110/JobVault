import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import { Application, APPLICATION_STATUSES } from './application.model.js';

function base(): { userId: mongoose.Types.ObjectId; jobId: mongoose.Types.ObjectId } {
  return { userId: new mongoose.Types.ObjectId(), jobId: new mongoose.Types.ObjectId() };
}

beforeAll(async () => {
  await startTestDatabase();
  await Application.init();
});
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

describe('Application model', () => {
  it('defaults to SAVED with savedAt and statusUpdatedAt set and no applied date or notes', async () => {
    const application = await Application.create(base());

    expect(application.status).toBe('SAVED');
    expect(application.savedAt).toBeInstanceOf(Date);
    expect(application.statusUpdatedAt).toBeInstanceOf(Date);
    expect(application.appliedAt).toBeNull();
    expect(application.notes).toBeNull();
    expect(application.createdAt).toBeInstanceOf(Date);
  });

  it.each(['userId', 'jobId'] as const)('requires %s', async (field) => {
    const data: Record<string, unknown> = { ...base() };
    delete data[field];

    await expect(Application.create(data)).rejects.toThrow(/validation failed/i);
  });

  it.each(APPLICATION_STATUSES)('accepts status %s', async (status) => {
    const application = await Application.create({ ...base(), status });
    expect(application.status).toBe(status);
  });

  it('rejects an unknown status', async () => {
    const data: Record<string, unknown> = { ...base(), status: 'HIRED' };

    await expect(Application.create(data)).rejects.toThrow(/validation failed/i);
  });

  it('rejects a second record for the same user and job', async () => {
    const data = base();
    await Application.create(data);

    await expect(Application.create(data)).rejects.toMatchObject({ code: 11000 });
    expect(await Application.countDocuments()).toBe(1);
  });

  it('lets different users track the same job, and one user track different jobs', async () => {
    const data = base();
    await Application.create(data);
    await Application.create({ ...data, userId: new mongoose.Types.ObjectId() });
    await Application.create({ ...data, jobId: new mongoose.Types.ObjectId() });

    expect(await Application.countDocuments()).toBe(3);
  });

  it('builds the unique (userId, jobId) index and the tracker list index', async () => {
    const indexes = await Application.collection.indexes();
    const unique = indexes.find((index) => JSON.stringify(index.key) === '{"userId":1,"jobId":1}');
    const keys = indexes.map((index) => JSON.stringify(index.key));

    expect(unique?.unique).toBe(true);
    expect(keys).toContain(JSON.stringify({ userId: 1, statusUpdatedAt: -1, _id: -1 }));
  });
});
