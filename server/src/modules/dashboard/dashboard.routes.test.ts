import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { loginAgent, registerFakeGoogleStrategy, type TestGoogleClaims } from '../../test/auth.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import { Application } from '../applications/application.model.js';
import { User } from '../auth/user.model.js';
import { Job } from '../jobs/job.model.js';

type Agent = ReturnType<typeof request.agent>;

interface DashboardBody {
  success: true;
  data: {
    counts: { saved: number; applications: number; interviews: number; jobsContributed: number };
    applicationsByStatus: Record<string, number>;
  };
}

const aliceClaims: TestGoogleClaims = {
  sub: 'google-alice',
  email: 'alice@example.com',
  email_verified: true,
  name: 'Alice',
};
const bobClaims: TestGoogleClaims = {
  sub: 'google-bob',
  email: 'bob@example.com',
  email_verified: true,
  name: 'Bob',
};

let app: ReturnType<typeof createApp>;
let alice: Agent;
let bob: Agent;

beforeAll(async () => {
  await startTestDatabase();
  await Promise.all([User.init(), Job.init(), Application.init()]);
  app = createApp();
  registerFakeGoogleStrategy();
});
afterAll(stopTestDatabase);
beforeEach(async () => {
  await clearTestDatabase();
  alice = await loginAgent(app, aliceClaims);
  bob = await loginAgent(app, bobClaims);
});

async function createJobAs(
  agent: Agent,
  visibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC',
): Promise<string> {
  const res = await agent.post('/api/jobs').send({
    title: 'Backend Engineer',
    company: 'Acme',
    sourceUrl: 'https://example.com/jobs/1',
    visibility,
  });
  expect(res.status).toBe(201);
  return (res.body as { data: { job: { id: string } } }).data.job.id;
}

async function saveAs(agent: Agent, jobId: string): Promise<string> {
  const res = await agent.post('/api/applications').send({ jobId });
  expect([200, 201]).toContain(res.status);
  return (res.body as { data: { application: { id: string } } }).data.application.id;
}

async function dashboardOf(agent: Agent): Promise<DashboardBody['data']> {
  const res = await agent.get('/api/dashboard');
  expect(res.status).toBe(200);
  return (res.body as DashboardBody).data;
}

describe('GET /api/dashboard', () => {
  it('requires a session', async () => {
    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, error: { code: 'UNAUTHORIZED' } });
  });

  it('returns all zeros for a new user', async () => {
    const data = await dashboardOf(alice);

    expect(data.counts).toEqual({ saved: 0, applications: 0, interviews: 0, jobsContributed: 0 });
    expect(data.applicationsByStatus).toEqual({
      SAVED: 0,
      APPLIED: 0,
      ASSESSMENT: 0,
      INTERVIEW: 0,
      OFFER: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    });
  });

  it('follows the tracker: bookmark, then move through statuses', async () => {
    const jobId = await createJobAs(bob);
    const applicationId = await saveAs(alice, jobId);
    expect((await dashboardOf(alice)).counts).toMatchObject({ saved: 1, applications: 0, interviews: 0 });

    await alice.patch(`/api/applications/${applicationId}`).send({ status: 'APPLIED' });
    expect((await dashboardOf(alice)).counts).toMatchObject({ saved: 0, applications: 1, interviews: 0 });

    await alice.patch(`/api/applications/${applicationId}`).send({ status: 'INTERVIEW' });
    expect((await dashboardOf(alice)).counts).toMatchObject({ saved: 0, applications: 1, interviews: 1 });

    await alice.patch(`/api/applications/${applicationId}`).send({ status: 'REJECTED' });
    const afterRejection = await dashboardOf(alice);
    expect(afterRejection.counts).toMatchObject({ saved: 0, applications: 1, interviews: 0 });
    expect(afterRejection.applicationsByStatus.REJECTED).toBe(1);

    await alice.delete(`/api/applications/${applicationId}`);
    expect((await dashboardOf(alice)).counts).toMatchObject({ saved: 0, applications: 0, interviews: 0 });
  });

  it('counts contributed jobs of both visibilities and drops deleted ones', async () => {
    await createJobAs(alice, 'PUBLIC');
    await createJobAs(alice, 'PRIVATE');
    const doomed = await createJobAs(alice, 'PUBLIC');
    await createJobAs(bob, 'PUBLIC');
    expect((await dashboardOf(alice)).counts.jobsContributed).toBe(3);

    await alice.delete(`/api/jobs/${doomed}`);

    expect((await dashboardOf(alice)).counts.jobsContributed).toBe(2);
    expect((await dashboardOf(bob)).counts.jobsContributed).toBe(1);
  });

  it('keeps two users independent, even on the same job', async () => {
    const jobId = await createJobAs(alice);
    const bobsApplication = await saveAs(bob, jobId);
    await bob.patch(`/api/applications/${bobsApplication}`).send({ status: 'INTERVIEW' });
    await saveAs(alice, jobId);

    expect((await dashboardOf(alice)).counts).toEqual({
      saved: 1,
      applications: 0,
      interviews: 0,
      jobsContributed: 1,
    });
    expect((await dashboardOf(bob)).counts).toEqual({
      saved: 0,
      applications: 1,
      interviews: 1,
      jobsContributed: 0,
    });
  });

  it('still counts tracked jobs that the poster hid or deleted', async () => {
    const hiddenJob = await createJobAs(bob);
    const removedJob = await createJobAs(bob);
    await saveAs(alice, hiddenJob);
    await saveAs(alice, removedJob);

    await bob.patch(`/api/jobs/${hiddenJob}`).send({ visibility: 'PRIVATE' });
    await bob.delete(`/api/jobs/${removedJob}?reason=FAKE_OR_MISLEADING`);

    const list = await alice.get('/api/applications');
    const states = (list.body as { data: { applications: { availability: { state: string } }[] } }).data
      .applications.map((a) => a.availability.state)
      .sort();
    expect(states).toEqual(['HIDDEN_BY_POSTER', 'REMOVED']); // the board still shows both cards

    expect((await dashboardOf(alice)).counts.saved).toBe(2); // so the dashboard counts both
  });

  it('ignores a userId sent in the query string', async () => {
    await saveAs(bob, await createJobAs(bob));

    const res = await alice.get('/api/dashboard').query({ userId: 'anything', user: 'bob' });

    expect(res.status).toBe(200);
    expect((res.body as DashboardBody).data.counts.saved).toBe(0);
  });

  it('exposes only the counts: no ids, emails or job content', async () => {
    await saveAs(alice, await createJobAs(bob));

    const res = await alice.get('/api/dashboard');
    const body = res.body as DashboardBody;

    expect(Object.keys(body)).toEqual(['success', 'data']);
    expect(Object.keys(body.data)).toEqual(['counts', 'applicationsByStatus']);
    const text = JSON.stringify(body);
    expect(text).not.toContain('alice@example.com');
    expect(text).not.toContain('Backend Engineer');
  });

  it('only answers GET', async () => {
    const res = await alice.post('/api/dashboard').send({});

    expect(res.status).toBe(404);
  });
});
