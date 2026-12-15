import { ApiError, GoogleGenAI } from '@google/genai';
import { AI_OUTPUT_JSON_SCHEMA, GeminiApiError, type GeminiRequest, type GeminiTransport } from './gemini.client.js';

/** Reads "7s" or "7.5s" style delays from a Google RPC error body. */
function parseDelayMs(value: unknown): number | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const match = /^(\d+(?:\.\d+)?)s$/.exec(value);
  return match?.[1] ? Math.round(Number(match[1]) * 1000) : undefined;
}

interface RpcDetail {
  '@type'?: string;
  retryDelay?: unknown;
  violations?: { quotaId?: unknown; quotaMetric?: unknown }[];
}

/**
 * Reduces an SDK error to the few facts the retry logic needs. The original message is dropped on
 * purpose: it can echo request details, and nothing from it is ever logged or stored.
 */
export function toApiError(error: unknown): GeminiApiError {
  if (!(error instanceof ApiError)) {
    return new GeminiApiError(0, 'Gemini request failed');
  }

  let retryAfterMs: number | undefined;
  let projectWide = false;
  let invalidKey = false;
  try {
    const body = JSON.parse(error.message) as { error?: { message?: unknown; details?: RpcDetail[] } };
    for (const detail of body.error?.details ?? []) {
      retryAfterMs ??= parseDelayMs(detail.retryDelay);
      for (const violation of detail.violations ?? []) {
        const id = `${String(violation.quotaId)} ${String(violation.quotaMetric)}`;
        // Per-project and per-day quotas are not relieved by trying another model.
        projectWide ||= /PerProject|PerDay|per_project|per_day/i.test(id);
      }
    }
    const text = typeof body.error?.message === 'string' ? body.error.message : '';
    invalidKey = /api key/i.test(text) && /invalid|not valid|expired/i.test(text);
  } catch {
    // Not a JSON body: classification falls back to the status code alone.
  }
  return new GeminiApiError(error.status, `Gemini API error ${error.status}`, {
    retryAfterMs,
    projectWide,
    invalidKey,
  });
}

/** The real transport. The key lives only inside this closure. */
export function createGeminiTransport(apiKey: string): GeminiTransport {
  const client = new GoogleGenAI({ apiKey });

  return {
    async generate({ model, prompt, signal }: GeminiRequest): Promise<string> {
      try {
        const response = await client.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseJsonSchema: AI_OUTPUT_JSON_SCHEMA,
            temperature: 0,
            maxOutputTokens: 1024,
            abortSignal: signal,
          },
        });
        const text = response.text;
        if (typeof text !== 'string' || text === '') {
          throw new GeminiApiError(502, 'Gemini returned no text');
        }
        return text;
      } catch (error) {
        if (signal.aborted) {
          throw new GeminiApiError(0, 'Gemini request timed out', { timedOut: true });
        }
        throw error instanceof GeminiApiError ? error : toApiError(error);
      }
    },
  };
}
