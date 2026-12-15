import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { loadWorkerConfig, type WorkerConfig } from '../config/worker-env.js';
import { ExtractionTask } from '../modules/extraction/extraction.model.js';
import type { ProcessorDeps } from '../modules/extraction/extraction.processor.js';
import { createGeminiExtractor } from '../modules/extraction/gemini.client.js';
import { createGeminiTransport } from '../modules/extraction/gemini.transport.js';
import { createPlaywrightFetcher } from '../modules/extraction/page-fetcher.js';
import { createRobotsChecker } from '../modules/extraction/robots.service.js';
import { redactSecrets } from '../utils/redact.js';
import { startExtractionWorker } from './extraction.runtime.js';

/**
 * Entry point of the extraction worker: a separate process from the API. Start it with
 * `npm run dev:worker` (development) or `npm run start:worker` (after `npm run build`).
 */

function describeGemini(config: WorkerConfig): string {
  if (!config.gemini) {
    return 'Gemini: disabled (no GEMINI_API_KEY); using page data only';
  }
  const [primary, fallback] = config.gemini.models;
  return `Gemini: enabled (primary=${primary ?? '?'}, fallback=${fallback ?? 'none'}), key present`;
}

async function main(): Promise<void> {
  const config = loadWorkerConfig(process.env);
  const secrets = [config.gemini?.apiKey, config.mongoUri, config.redisUrl];
  const log = (message: string): void => console.log(redactSecrets(message, secrets));

  await connectDatabase(config.mongoUri);
  await ExtractionTask.init();
  log('Connected to MongoDB');
  log(describeGemini(config));

  const fetcher = createPlaywrightFetcher({
    navigationTimeoutMs: config.navigationTimeoutMs,
    taskTimeoutMs: config.taskTimeoutMs,
    extraRestrictedDomains: config.extraRestrictedDomains,
  });
  const deps: ProcessorDeps = {
    fetcher,
    robots: createRobotsChecker({ url: { extraRestrictedDomains: config.extraRestrictedDomains } }),
    ai: config.gemini
      ? createGeminiExtractor({
          transport: createGeminiTransport(config.gemini.apiKey),
          models: config.gemini.models,
          onEvent: (event) => log(`gemini: ${event.type}`),
        })
      : null,
    extraRestrictedDomains: config.extraRestrictedDomains,
    log: (event) => log(`task ${event.taskId} ${event.stage}${event.outcome ? ` ${event.outcome}` : ''}`),
  };

  const handle = startExtractionWorker({
    redisUrl: config.redisUrl,
    concurrency: config.concurrency,
    deps,
    log,
  });
  log(`Extraction worker started (concurrency ${config.concurrency})`);

  let stopping = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (stopping) {
      return;
    }
    stopping = true;
    log(`${signal} received, shutting down...`);
    setTimeout(() => process.exit(1), 30_000).unref();
    await handle.close(); // lets running tasks finish
    await fetcher.close();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  // Config errors name variables, never values; redaction covers anything else.
  const message = error instanceof Error ? error.message : 'unknown error';
  console.error('Extraction worker failed to start:', redactSecrets(message, [process.env.GEMINI_API_KEY]));
  process.exit(1);
});
