import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import {
  Application,
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../applications/application.model.js';
import { Job, type IJob } from '../jobs/job.model.js';
import { getDashboard } from './dashboard.service.js';

beforeAll(async () => {
  await startTestDatabase();
  await Promise.all([Job.init(), Application.init()]);
});
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const alice = new Types.ObjectId();
const bob = new Types.ObjectId();

async function addJob(
  createdBy: Types.ObjectId,
  overrides: Partial<Pick<IJob, 'visibility' | 'deletedAt' | 'deletionReason'>> = {},
): Promise<Types.ObjectId> {
  const job = await Job.create({
    title: 'Engineer',
    company: 'Acme',
    sourceUrl: 'https://example.com/job',
    visibility: 'PUBLIC',
    createdBy,
    ...overrides,
  });
  return job._id;
}

async function track(
  userId: Types.ObjectId,
  status: ApplicationStatus,
  jobId?: Types.ObjectId,
): Promise<void> {
  await Application.create({ userId, jobId: jobId ?? new Types.ObjectId(), status });
}

describe('getDashboard', () => {
  it('returns zero for every count and every status when the user has nothing', async () => {
    const result = await getDashboard(alice.toString());

    expect(result.counts).toEqual({ saved: 0, applications: 0, interviews: 0, jobsContributed: 0 });
    expect(Object.keys(result.applicationsByStatus)).toEqual([...APPLICATION_STATUSES]);
    expect(Object.values(result.applicationsByStatus).every((count) => count === 0)).toBe(true);
  });

  it('counts each status separately in the breakdown', async () => {
    const plan: [ApplicationStatus, number][] = [
      ['SAVED', 3],
      ['APPLIED', 2],
      ['ASSESSMENT', 1],
      ['INTERVIEW', 4],
      ['OFFER', 1],
      ['REJECTED', 2],
      ['WITHDRAWN', 1],
    ];
    for (const [status, count] of plan) {
      for (let i = 0; i < count; i += 1) {
        await track(alice, status);
      }
    }

    const result = await getDashboard(alice.toString());

    expect(result.applicationsByStatus).toEqual(Object.fromEntries(plan));
  });

  it('defines saved, applications and interviews from the status', async () => {
    await track(alice, 'SAVED');
    await track(alice, 'SAVED');
    await track(alice, 'APPLIED');
    await track(alice, 'INTERVIEW');
    await track(alice, 'OFFER');
    await track(alice, 'REJECTED');
    await track(alice, 'WITHDRAWN');

    const { counts } = await getDashboard(alice.toString());

    expect(counts.saved).toBe(2);
    expect(counts.applications).toBe(5); // everything except SAVED
    expect(counts.interviews).toBe(1); // currently INTERVIEW only
  });

  it('keeps saved + applications equal to the number of records', async () => {
    for (const status of APPLICATION_STATUSES) {
      await track(alice, status);
      await track(alice, status);
    }

    const { counts } = await getDashboard(alice.toString());

    expect(counts.saved + counts.applications).toBe(await Application.countDocuments({ userId: alice }));
  });

  it("ignores other users' application records", async () => {
    await track(alice, 'APPLIED');
    await track(bob, 'SAVED');
    await track(bob, 'INTERVIEW');
    await track(bob, 'INTERVIEW');

    const result = await getDashboard(alice.toString());

    expect(result.counts).toEqual({ saved: 0, applications: 1, interviews: 0, jobsContributed: 0 });
  });

  it('does not count other users tracking my job', async () => {
    const jobId = await addJob(alice);
    await track(bob, 'INTERVIEW', jobId);

    const result = await getDashboard(alice.toString());

    expect(result.counts.interviews).toBe(0);
    expect(result.counts.jobsContributed).toBe(1);
  });

  it('still counts applications whose job is hidden or removed', async () => {
    const hidden = await addJob(bob, { visibility: 'PRIVATE' });
    const removed = await addJob(bob, { deletedAt: new Date(), deletionReason: 'FAKE_OR_MISLEADING' });
    await track(alice, 'SAVED', hidden);
    await track(alice, 'INTERVIEW', removed);
    await track(alice, 'APPLIED', new Types.ObjectId()); // job document does not exist at all

    const { counts } = await getDashboard(alice.toString());

    expect(counts).toEqual({ saved: 1, applications: 2, interviews: 1, jobsContributed: 0 });
  });

  describe('jobsContributed', () => {
    it('counts the callers own PUBLIC and PRIVATE jobs', async () => {
      await addJob(alice, { visibility: 'PUBLIC' });
      await addJob(alice, { visibility: 'PRIVATE' });

      expect((await getDashboard(alice.toString())).counts.jobsContributed).toBe(2);
    });

    it('excludes deleted jobs and other users jobs', async () => {
      await addJob(alice);
      await addJob(alice, { deletedAt: new Date(), deletionReason: 'REMOVED_BY_CREATOR' });
      await addJob(bob);
      await addJob(bob, { visibility: 'PRIVATE' });

      expect((await getDashboard(alice.toString())).counts.jobsContributed).toBe(1);
    });
  });
});
