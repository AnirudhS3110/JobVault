/**
 * Does `a` look same-site with `b`? Used only for a start-up warning, so it is a heuristic:
 * hosts match, one is a subdomain of the other, or they share the same parent domain
 * (app.example.com and api.example.com). It does not consult the public-suffix list.
 */
export function isLikelySameSite(a: string, b: string): boolean {
  const hostA = new URL(a).hostname.toLowerCase();
  const hostB = new URL(b).hostname.toLowerCase();

  if (hostA === hostB) return true;
  if (hostA.endsWith(`.${hostB}`) || hostB.endsWith(`.${hostA}`)) return true;

  const partsA = hostA.split('.');
  const partsB = hostB.split('.');
  if (partsA.length < 3 || partsB.length < 3) return false;
  return partsA.slice(1).join('.') === partsB.slice(1).join('.');
}

/** Problems with the configured URLs that would break the session cookie in production. */
export function deploymentWarnings(clientUrl: string, callbackUrl: string): string[] {
  const warnings: string[] = [];
  if (new URL(clientUrl).protocol !== 'https:') {
    warnings.push('CLIENT_URL is not https: the Secure session cookie will not be sent by browsers.');
  }
  if (new URL(callbackUrl).protocol !== 'https:') {
    warnings.push('GOOGLE_CALLBACK_URL is not https: the Secure session cookie will not be sent by browsers.');
  }
  if (!isLikelySameSite(clientUrl, callbackUrl)) {
    warnings.push(
      'CLIENT_URL and GOOGLE_CALLBACK_URL look cross-site: the SameSite=Lax session cookie will not be shared. ' +
        'Host the frontend and API on one parent domain (for example app.example.com and api.example.com).',
    );
  }
  return warnings;
}
