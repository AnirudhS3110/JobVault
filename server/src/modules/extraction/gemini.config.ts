export interface GeminiConfig {
  apiKey: string;
  /** Primary first, then the fallback if one is configured. */
  models: string[];
}

const PLACEHOLDER = /^(your[-_ ]|changeme|placeholder|example|xxx|todo)/i;

/**
 * Reads the Gemini settings. Returns null when AI is not configured (the worker then uses page data only). A half-configured setup is an error, never silently ignored. Error messages name
 * the variable, never its value.
 */
export function loadGeminiConfig(
  source: Record<string, string | undefined>,
): GeminiConfig | null {
  const apiKey = source.GEMINI_API_KEY?.trim() ?? '';
  const primary = source.GEMINI_MODEL_PRIMARY?.trim() ?? '';
  const fallback = source.GEMINI_MODEL_FALLBACK?.trim() ?? '';

  if (apiKey === '') {
    return null;
  }
  if (PLACEHOLDER.test(apiKey)) {
    throw new Error('GEMINI_API_KEY still holds the placeholder from .env.example; set a real key or leave it empty');
  }
  if (primary === '') {
    throw new Error('GEMINI_MODEL_PRIMARY is required when GEMINI_API_KEY is set');
  }
  return { apiKey, models: fallback !== '' && fallback !== primary ? [primary, fallback] : [primary] };
}
