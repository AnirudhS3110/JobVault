import 'dotenv/config';
import { describe, expect, it } from 'vitest';
import { aiOutputSchema, buildPrompt, GeminiApiError } from './gemini.client.js';
import { loadGeminiConfig } from './gemini.config.js';
import { createGeminiTransport } from './gemini.transport.js';

// Real Gemini API, only when GEMINI_API_KEY and GEMINI_MODEL_PRIMARY are configured. It sends one
// tiny made-up sentence per model and reports pass/fail plus the HTTP status. It never prints the
// key, the prompt or the response. A failure here can mean a wrong model name, a key problem or an
// exhausted quota in your own Google AI Studio project: check the status code.
const config = loadGeminiConfig(process.env);

describe.skipIf(config === null)('Gemini connectivity', () => {
  const models = config?.models ?? [];

  it.each(models)('model %s answers with output that matches the schema', async (model) => {
    const transport = createGeminiTransport(config?.apiKey ?? '');
    const page = 'Backend Engineer at Acme Corp. Location: Chennai, India. Full-time.';

    const raw = await transport
      .generate({ model, prompt: buildPrompt(page), signal: AbortSignal.timeout(20_000) })
      .catch((error: unknown) => {
        const status = error instanceof GeminiApiError ? error.status : 'unknown';
        throw new Error(`Gemini model "${model}" failed with status ${String(status)}`);
      });

    const parsed = aiOutputSchema.safeParse(JSON.parse(raw));
    expect(parsed.success, `model "${model}" returned output that does not match the schema`).toBe(true);
  });
});

describe.skipIf(config !== null)('Gemini connectivity (skipped)', () => {
  it.skip('GEMINI_API_KEY / GEMINI_MODEL_PRIMARY are not configured', () => undefined);
});
