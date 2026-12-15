import { z } from 'zod';
import { parseRestrictedDomainList } from '../modules/extraction/url-guard.js';

/**
 * Extra domains that are never extracted. They are added to the built-in list (LinkedIn and its
 * short-link domain) and can never replace or shorten it.
 */
export const blockedDomainsField = z
  .string()
  .default('')
  .transform((value, ctx) => {
    try {
      return parseRestrictedDomainList(value);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'must be a comma-separated list of domain names' });
      return z.NEVER;
    }
  });
