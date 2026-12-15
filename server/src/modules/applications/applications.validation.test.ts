import { describe, expect, it } from 'vitest';
import {
  applicationIdParamsSchema,
  createApplicationSchema,
  listApplicationsQuerySchema,
  updateApplicationSchema,
} from './applications.validation.js';

const validId = '665f1c2e9b1e8a0012345678';

describe('createApplicationSchema', () => {
  it('accepts a job id', () => {
    expect(createApplicationSchema.parse({ jobId: validId })).toEqual({ jobId: validId });
  });

  it.each([{}, { jobId: '' }, { jobId: 'abc' }, { jobId: 123 }, { jobId: validId + '0' }])(
    'rejects %j',
    (body) => {
      expect(createApplicationSchema.safeParse(body).success).toBe(false);
    },
  );

  it.each(['userId', 'status', 'savedAt', 'notes', 'id'])('rejects the extra field %s', (field) => {
    expect(createApplicationSchema.safeParse({ jobId: validId, [field]: 'x' }).success).toBe(false);
  });
});

describe('updateApplicationSchema', () => {
  it('accepts each field on its own', () => {
    expect(updateApplicationSchema.parse({ status: 'APPLIED' })).toEqual({ status: 'APPLIED' });
    expect(updateApplicationSchema.parse({ notes: 'Call on Monday' })).toEqual({
      notes: 'Call on Monday',
    });
    expect(updateApplicationSchema.parse({ appliedAt: '2026-12-01' }).appliedAt).toEqual(
      new Date('2026-12-01'),
    );
  });

  it.each(['SAVED', 'APPLIED', 'ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN'])(
    'accepts status %s',
    (status) => {
      expect(updateApplicationSchema.parse({ status }).status).toBe(status);
    },
  );

  it.each(['applied', 'HIRED', '', null, 1])('rejects status %j', (status) => {
    expect(updateApplicationSchema.safeParse({ status }).success).toBe(false);
  });

  it('trims notes, stores an empty string as null and accepts null', () => {
    expect(updateApplicationSchema.parse({ notes: '  hello  ' }).notes).toBe('hello');
    expect(updateApplicationSchema.parse({ notes: '   ' }).notes).toBeNull();
    expect(updateApplicationSchema.parse({ notes: null }).notes).toBeNull();
  });

  it('limits notes to 5000 characters', () => {
    expect(updateApplicationSchema.safeParse({ notes: 'a'.repeat(5000) }).success).toBe(true);
    expect(updateApplicationSchema.safeParse({ notes: 'a'.repeat(5001) }).success).toBe(false);
  });

  it('accepts a date, an ISO datetime with offset, or null for appliedAt', () => {
    expect(updateApplicationSchema.parse({ appliedAt: '2026-12-01T10:00:00Z' }).appliedAt).toEqual(
      new Date('2026-12-01T10:00:00Z'),
    );
    expect(updateApplicationSchema.parse({ appliedAt: null }).appliedAt).toBeNull();
  });

  it.each(['yesterday', '2026-13-45', '12/01/2026', 20261201, ''])(
    'rejects appliedAt %j',
    (appliedAt) => {
      expect(updateApplicationSchema.safeParse({ appliedAt }).success).toBe(false);
    },
  );

  it('rejects an empty body', () => {
    expect(updateApplicationSchema.safeParse({}).success).toBe(false);
  });

  it.each(['userId', 'jobId', 'savedAt', 'statusUpdatedAt', 'createdAt', 'id', '_id'])(
    'rejects the server-controlled field %s',
    (field) => {
      expect(updateApplicationSchema.safeParse({ status: 'APPLIED', [field]: validId }).success).toBe(
        false,
      );
    },
  );
});

describe('applicationIdParamsSchema', () => {
  it('accepts a 24-character hex id and rejects anything else', () => {
    expect(applicationIdParamsSchema.safeParse({ id: validId }).success).toBe(true);
    expect(applicationIdParamsSchema.safeParse({ id: 'nope' }).success).toBe(false);
    expect(applicationIdParamsSchema.safeParse({}).success).toBe(false);
  });
});

describe('listApplicationsQuerySchema', () => {
  it('defaults to page 1, 50 per page and no status filter', () => {
    expect(listApplicationsQuerySchema.parse({})).toEqual({ page: 1, limit: 50 });
  });

  it('coerces numeric strings and accepts a status filter', () => {
    expect(listApplicationsQuerySchema.parse({ page: '2', limit: '100', status: 'INTERVIEW' })).toEqual({
      page: 2,
      limit: 100,
      status: 'INTERVIEW',
    });
  });

  it.each([{ page: '0' }, { page: '1.5' }, { limit: '0' }, { limit: '101' }, { status: 'HIRED' }])(
    'rejects %j',
    (query) => {
      expect(listApplicationsQuerySchema.safeParse(query).success).toBe(false);
    },
  );
});
