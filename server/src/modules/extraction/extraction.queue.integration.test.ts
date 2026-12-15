import 'dotenv/config';
import { Queue } from 'bullmq';
import { Types } from 'mongoose';
import { afterAll, describe, expect, it } from 'vitest';
import { isReachable } from '../../test/service-available.js';
import { createExtractionProducer, EXTRACTION_QUEUE_NAME } from './extraction.queue.js';
import { createRedisClient, parseRedisUrl } from './redis-connection.js';

// Real Redis (docker compose up -d redis). Skipped, with the reason shown, when unreachable.
const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const redis = parseRedisUrl(redisUrl);
const available = await isReachable(redis.host, redis.port);

describe.skipIf(!available)('extraction producer against real Redis', () => {
  const producer = createExtractionProducer(redisUrl);
  const inspectorConnection = createRedisClient(redisUrl, { maxRetriesPerRequest: null });
  const inspector = new Queue(EXTRACTION_QUEUE_NAME, { connection: inspectorConnection });
  const taskId = new Types.ObjectId().toString();

  afterAll(async () => {
    await (await inspector.getJob(taskId))?.remove();
    await inspector.close();
    inspectorConnection.disconnect();
    await producer.close();
  });

  it('queues a job whose payload is only the task id, with the task id as job id', async () => {
    await producer.enqueue(taskId);

    const job = await inspector.getJob(taskId);
    expect(job?.id).toBe(taskId);
    expect(job?.data).toEqual({ taskId });
    expect(job?.opts.attempts).toBe(2);
  });

  it('does not queue the same task twice', async () => {
    await producer.enqueue(taskId);
    await producer.enqueue(taskId);

    const waiting = await inspector.getJobs(['waiting', 'delayed', 'active']);
    expect(waiting.filter((job) => job.id === taskId)).toHaveLength(1);
  });
});

describe.skipIf(available)('extraction producer against real Redis (skipped)', () => {
  it.skip(`Redis is not reachable at ${redis.host}:${redis.port}; run "docker compose up -d redis"`, () => undefined);
});
