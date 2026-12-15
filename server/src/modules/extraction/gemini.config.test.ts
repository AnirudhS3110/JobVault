import { describe, expect, it } from 'vitest';
import { loadGeminiConfig } from './gemini.config.js';

describe('loadGeminiConfig', () => {
  it('is disabled when no key is set', () => {
    expect(loadGeminiConfig({})).toBeNull();
    expect(loadGeminiConfig({ GEMINI_API_KEY: '  ', GEMINI_MODEL_PRIMARY: 'm' })).toBeNull();
  });

  it('returns the key and the models in order', () => {
    expect(
      loadGeminiConfig({ GEMINI_API_KEY: 'k-real-looking-value', GEMINI_MODEL_PRIMARY: ' a ', GEMINI_MODEL_FALLBACK: 'b' }),
    ).toEqual({ apiKey: 'k-real-looking-value', models: ['a', 'b'] });
  });

  it('works without a fallback and ignores a fallback equal to the primary', () => {
    expect(loadGeminiConfig({ GEMINI_API_KEY: 'k1234567890', GEMINI_MODEL_PRIMARY: 'a' })?.models).toEqual(['a']);
    expect(loadGeminiConfig({ GEMINI_API_KEY: 'k1234567890', GEMINI_MODEL_PRIMARY: 'a', GEMINI_MODEL_FALLBACK: 'a' })?.models).toEqual(['a']);
  });

  it('refuses a key without a primary model', () => {
    expect(() => loadGeminiConfig({ GEMINI_API_KEY: 'k1234567890' })).toThrow(/GEMINI_MODEL_PRIMARY/);
  });

  it('refuses the placeholder from .env.example, and never echoes a key in errors', () => {
    expect(() => loadGeminiConfig({ GEMINI_API_KEY: 'your-gemini-api-key', GEMINI_MODEL_PRIMARY: 'a' })).toThrow(/placeholder/);
    const secret = 'fake-test-secret-value-1234';
    try {
      loadGeminiConfig({ GEMINI_API_KEY: secret });
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });
});
