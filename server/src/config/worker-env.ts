import { z } from 'zod';
import { loadGeminiConfig, type GeminiConfig } from '../modules/extraction/gemini.config.js';
import { blockedDomainsField } from './env-fields.js';

/**
 * Settings for the extraction worker process. It reads only what it needs: no Google sign-in,
 * session or CORS variables, so the worker can run on a host that never holds them.
 */
const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().min(1),
  REDIS_URL: z.url({ protocol: /^rediss?$/, error: 'must be a redis:// or rediss:// URL' }),
  EXTRACTION_BLOCKED_DOMAINS: blockedDomainsField,
  EXTRACTION_CONCURRENCY: z.coerce.number().int().min(1).max(4).default(2),
  EXTRACTION_NAV_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(20_000),
  EXTRACTION_TASK_TIMEOUT_MS: z.coerce.number().int().min(5000).max(180_000).default(60_000),
});

export interface WorkerConfig {
  nodeEnv: 'development' | 'production' | 'test';
  mongoUri: string;
  redisUrl: string;
  extraRestrictedDomains: string[];
  concurrency: number;
  navigationTimeoutMs: number;
  taskTimeoutMs: number;
  /** Null when AI help is not configured. */
  gemini: GeminiConfig | null;
}

/** Throws one error naming every invalid variable (never its value). */
export function loadWorkerConfig(source: Record<string, string | undefined>): WorkerConfig {
  // An empty value in .env means "use the default".
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = workerEnvSchema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid worker configuration:\n${issues}`);
  }

  const env = result.data;
  return {
    nodeEnv: env.NODE_ENV,
    mongoUri: env.MONGODB_URI,
    redisUrl: env.REDIS_URL,
    extraRestrictedDomains: env.EXTRACTION_BLOCKED_DOMAINS,
    concurrency: env.EXTRACTION_CONCURRENCY,
    navigationTimeoutMs: env.EXTRACTION_NAV_TIMEOUT_MS,
    taskTimeoutMs: env.EXTRACTION_TASK_TIMEOUT_MS,
    gemini: loadGeminiConfig(source),
  };
}
