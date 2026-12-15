import { AppError } from '../../utils/app-error.js';
import type { GoogleClaims } from './auth.validation.js';
import { User, type UserDocument } from './user.model.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  profilePicture: string | null;
  createdAt: Date;
}

export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    profilePicture: user.profilePicture,
    createdAt: user.createdAt,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

/**
 * Returns the user for a verified Google identity, creating it on first login.
 * Users are identified by their Google account ID, never by email alone.
 */
export async function findOrCreateGoogleUser(claims: GoogleClaims): Promise<UserDocument> {
  if (!claims.email_verified) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Google account email is not verified');
  }

  const existing = await User.findOne({ googleId: claims.sub });
  if (existing) {
    return existing;
  }

  try {
    return await User.create({
      googleId: claims.sub,
      email: claims.email,
      name: claims.name ?? claims.email.split('@')[0] ?? claims.email,
      profilePicture: claims.picture ?? null,
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) {
      throw err;
    }

    // A concurrent first login for the same Google account may have created it.
    const created = await User.findOne({ googleId: claims.sub });
    if (created) {
      return created;
    }
    throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'This email is already registered');
  }
}

export async function findUserById(id: string): Promise<UserDocument | null> {
  return User.findById(id);
}
