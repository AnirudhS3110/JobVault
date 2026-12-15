import { z } from 'zod';
import { AppError } from '../../utils/app-error.js';

export const googleClaimsSchema = z.object({
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.boolean(),
  name: z.string().min(1).optional(),
  picture: z.url().optional(),
});

export type GoogleClaims = z.infer<typeof googleClaimsSchema>;

function decodeJwtPayload(idToken: string): unknown {
  const parts = idToken.split('.');
  const payload = parts[1];
  if (parts.length !== 3 || !payload) {
    throw new AppError(401, 'INVALID_ID_TOKEN', 'Malformed ID token');
  }

  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as unknown;
  } catch {
    throw new AppError(401, 'INVALID_ID_TOKEN', 'Malformed ID token');
  }
}

/**
 * Extracts and validates the identity claims from the ID token Google returned.
 * passport-openidconnect has already verified issuer, audience, expiry, state and
 * nonce, and the token was received directly from Google's token endpoint over TLS.
 */
export function parseGoogleClaims(idToken: string | object): GoogleClaims {
  const raw = typeof idToken === 'string' ? decodeJwtPayload(idToken) : idToken;
  const result = googleClaimsSchema.safeParse(raw);

  if (!result.success) {
    throw new AppError(401, 'INVALID_ID_TOKEN', 'ID token is missing required identity claims');
  }

  return result.data;
}
