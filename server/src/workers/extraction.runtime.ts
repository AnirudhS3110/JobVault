import { UnrecoverableError, Worker } from 'bullmq';
import { z } from 'zod';
import { EXTRACTION_QUEUE_NAME } from '../modules/extraction/extraction.queue.js';
import { processExtractionTask, type ProcessorDeps } from '../modules/extraction/extraction.processor.js';
import { createRedisClient } from '../modules/extraction/redis-connection.js';

/*
 * The worker's end of the queue. It talks to the API only through Redis, and to MongoDB only
 * through the processor, which writes ExtractionTask lifecycle fields and nothing else.
 */

const payloadSchema = z.object({ taskId: z.string().regex(/^[0-9a-fA-F]{24}$/) });

export interface ExtractionWorkerOptions {
  redisUrl: string;
  concurrency: number;
  deps: ProcessorDeps;
  queueName?: string;
  /** At most this many jobs start per minute, whatever the concurrency. */
  jobsPerMinute?: number;
  /** Receives job id and error class only; never messages, payloads or secrets. */
  log?: (message: string) => void;
}

export interface ExtractionWorkerHandle {
  worker: Worker;
  close(): Promise<void>;
}

export function startExtractionWorker(options: ExtractionWorkerOptions): ExtractionWorkerHandle {
  const log = options.log ?? (() => undefined);
  const connection = createRedisClient(options.redisUrl, { maxRetriesPerRequest: null });

  const worker = new Worker(
    options.queueName ?? EXTRACTION_QUEUE_NAME,
    async (job) => {
      const payload = payloadSchema.safeParse(job.data);
      if (!payload.success) {
        // A malformed payload can never succeed: do not retry it.
        throw new UnrecoverableError('Invalid job payload');
      }
      await processExtractionTask(payload.data.taskId, options.deps, {
        attempt: job.attemptsMade + 1,
        maxAttempts: job.opts.attempts ?? 1,
      });
    },
    {
      connection,
      concurrency: options.concurrency,
      limiter: { max: options.jobsPerMinute ?? 10, duration: 60_000 },
    },
  );

  worker.on('error', (error) => log(`queue error: ${error.name}`));
  worker.on('failed', (job, error) => log(`job ${job?.id ?? '?'} failed: ${error.name}`));

  return {
    worker,
    async close(): Promise<void> {
      await worker.close();
      connection.disconnect();
    },
  };
}
