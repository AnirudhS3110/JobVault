import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import { AppError } from '../../utils/app-error.js';
import { findOrCreateGoogleUser, toPublicUser } from './auth.service.js';
import { parseGoogleClaims, type GoogleClaims } from './auth.validation.js';
import { User } from './user.model.js';

const claims: GoogleClaims = {
  sub: 'google-sub-1',
  email: 'Jane.Doe@example.com',
  email_verified: true,
  name: 'Jane Doe',
  picture: 'https://example.com/jane.png',
};

function fakeIdToken(payload: object): string {
  const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'RS256' })}.${encode(payload)}.signature`;
}

beforeAll(async () => {
  await startTestDatabase();
  await User.init();
});
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

describe('findOrCreateGoogleUser', () => {
  it('creates a user on first login', async () => {
    const user = await findOrCreateGoogleUser(claims);

    expect(user.googleId).toBe('google-sub-1');
    expect(user.email).toBe('jane.doe@example.com');
    expect(user.name).toBe('Jane Doe');
    expect(user.profilePicture).toBe('https://example.com/jane.png');
    expect(await User.countDocuments()).toBe(1);
  });

  it('returns the same user on later logins without creating duplicates', async () => {
    const first = await findOrCreateGoogleUser(claims);
    const second = await findOrCreateGoogleUser(claims);

    expect(second.id).toBe(first.id);
    expect(await User.countDocuments()).toBe(1);
  });

  it('creates only one user for concurrent first logins', async () => {
    const results = await Promise.all([
      findOrCreateGoogleUser(claims),
      findOrCreateGoogleUser(claims),
      findOrCreateGoogleUser(claims),
    ]);

    expect(new Set(results.map((user) => user.id)).size).toBe(1);
    expect(await User.countDocuments()).toBe(1);
  });

  it('rejects accounts whose email is not verified', async () => {
    await expect(
      findOrCreateGoogleUser({ ...claims, email_verified: false }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'EMAIL_NOT_VERIFIED' });
    expect(await User.countDocuments()).toBe(0);
  });

  it('stores a null picture and falls back to the email name when absent', async () => {
    const user = await findOrCreateGoogleUser({
      sub: 'google-sub-2',
      email: 'sam@example.com',
      email_verified: true,
    });

    expect(user.name).toBe('sam');
    expect(user.profilePicture).toBeNull();
  });

  it('refuses a different Google account that reuses an existing email', async () => {
    await findOrCreateGoogleUser(claims);

    await expect(
      findOrCreateGoogleUser({ ...claims, sub: 'google-sub-other' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'EMAIL_ALREADY_REGISTERED' });
    expect(await User.countDocuments()).toBe(1);
  });
});

describe('toPublicUser', () => {
  it('does not expose the Google ID', async () => {
    const user = await findOrCreateGoogleUser(claims);
    const publicUser = toPublicUser(user);

    expect(Object.keys(publicUser).sort()).toEqual(
      ['createdAt', 'email', 'id', 'name', 'profilePicture'].sort(),
    );
  });
});

describe('parseGoogleClaims', () => {
  it('parses a valid ID token payload', () => {
    expect(parseGoogleClaims(fakeIdToken(claims))).toEqual(claims);
  });

  it('rejects malformed tokens', () => {
    expect(() => parseGoogleClaims('not-a-jwt')).toThrow(AppError);
    expect(() => parseGoogleClaims('a.%%%.c')).toThrow(AppError);
  });

  it('rejects payloads missing required claims', () => {
    expect(() => parseGoogleClaims(fakeIdToken({ sub: 'x' }))).toThrow(AppError);
    expect(() =>
      parseGoogleClaims(fakeIdToken({ ...claims, email: 'not-an-email' })),
    ).toThrow(AppError);
  });
});
