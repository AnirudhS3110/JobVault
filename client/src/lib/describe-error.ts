import { isApiError } from '@/services/api-error'

// Codes the client makes up itself (services/api-client.ts) have no useful server message.
const CLIENT_MESSAGES: Record<string, string> = {
  NETWORK_ERROR: 'JobVault could not be reached. Check your connection and try again.',
  TIMEOUT: 'The server took too long to answer. Try again in a moment.',
  INVALID_RESPONSE: 'The server sent an answer the app could not read. Try again in a moment.',
}
const FALLBACK_MESSAGE = 'Something went wrong. Try again in a moment.'

/** What to tell the user about a failure: our own text for client-side codes, the server's message for server-coded ones. */
export function describeError(error: unknown): string {
  if (!isApiError(error)) return FALLBACK_MESSAGE
  return CLIENT_MESSAGES[error.code] ?? (error.message || FALLBACK_MESSAGE)
}
