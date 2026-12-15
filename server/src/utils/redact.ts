/**
 * Removes secrets from text before it is logged. Known secret values are replaced wherever they
 * occur, and the password part of any URL with credentials is masked even if it is not known.
 */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let redacted = text.replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]*:)[^\s/@]+@/gi, '$1[REDACTED]@');
  for (const secret of secrets) {
    if (secret && secret.length >= 8) {
      redacted = redacted.split(secret).join('[REDACTED]');
    }
  }
  return redacted;
}
