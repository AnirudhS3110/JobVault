import { z } from 'zod';
import { JOB_DELETION_REASONS, JOB_VISIBILITIES } from './job.model.js';

export const MAX_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE = 20;

const MAX_URL_LENGTH = 2048;
const MAX_SKILLS = 30;

/** Syntactic check only: http(s), parseable, no embedded credentials. Nothing is fetched here. */
function isPlainHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.username === '' &&
      url.password === ''
    );
  } catch {
    return false;
  }
}

const httpUrl = z
  .string()
  .trim()
  .min(1)
  .max(MAX_URL_LENGTH)
  .refine(isPlainHttpUrl, 'Must be a valid http(s) URL without embedded credentials');

const emptyToNull = (value: string | null): string | null => (value === '' ? null : value);

/** Optional free-text field: trimmed, an empty string becomes null. */
const nullableText = (maxLength: number) =>
  z.string().trim().max(maxLength).nullable().transform(emptyToNull);

const nullableUrl = z
  .string()
  .trim()
  .nullable()
  .transform(emptyToNull)
  .pipe(z.union([z.null(), httpUrl]));

const skillsField = z
  .array(z.string().trim().min(1).max(50))
  .max(MAX_SKILLS)
  .transform((skills) => {
    const seen = new Set<string>();
    return skills.filter((skill) => {
      const key = skill.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  });

/** `YYYY-MM-DD` or an ISO 8601 datetime with offset, parsed to a Date; `null` means none. */
export const nullableDateField = z
  .union([z.iso.date(), z.iso.datetime({ offset: true })])
  .transform((value) => new Date(value))
  .nullable();

const requiredText = z.string().trim().min(1).max(200);

/** Fields a client may send. `createdBy`, `deletedAt` and timestamps are never accepted. */
const jobFields = {
  title: requiredText,
  company: requiredText,
  description: nullableText(20000),
  sourceUrl: httpUrl,
  applicationUrl: nullableUrl,
  location: nullableText(200),
  employmentType: nullableText(100),
  experience: nullableText(200),
  salary: nullableText(200),
  internshipDuration: nullableText(100),
  skills: skillsField,
  closingDate: nullableDateField,
  visibility: z.enum(JOB_VISIBILITIES),
};

export const createJobSchema = z.strictObject({
  title: jobFields.title,
  company: jobFields.company,
  sourceUrl: jobFields.sourceUrl,
  description: jobFields.description.default(null),
  applicationUrl: jobFields.applicationUrl.default(null),
  location: jobFields.location.default(null),
  employmentType: jobFields.employmentType.default(null),
  experience: jobFields.experience.default(null),
  salary: jobFields.salary.default(null),
  internshipDuration: jobFields.internshipDuration.default(null),
  skills: jobFields.skills.default([]),
  closingDate: jobFields.closingDate.default(null),
  // Never publish by accident: omitting visibility keeps the job private.
  visibility: jobFields.visibility.default('PRIVATE'),
});

export const updateJobSchema = z
  .strictObject({
    title: jobFields.title.optional(),
    company: jobFields.company.optional(),
    sourceUrl: jobFields.sourceUrl.optional(),
    description: jobFields.description.optional(),
    applicationUrl: jobFields.applicationUrl.optional(),
    location: jobFields.location.optional(),
    employmentType: jobFields.employmentType.optional(),
    experience: jobFields.experience.optional(),
    salary: jobFields.salary.optional(),
    internshipDuration: jobFields.internshipDuration.optional(),
    skills: jobFields.skills.optional(),
    closingDate: jobFields.closingDate.optional(),
    visibility: jobFields.visibility.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, 'At least one field is required');

export const jobIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid job id'),
});

/** Optional on DELETE; omitting it records a plain removal by the creator. */
export const deleteJobQuerySchema = z.object({
  reason: z.enum(JOB_DELETION_REASONS).default('REMOVED_BY_CREATOR'),
});

const searchTerm = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((value) => (value ? value : undefined));

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

export const exploreQuerySchema = z.object({ q: searchTerm, ...pagination });

export const myJobsQuerySchema = z.object({
  q: searchTerm,
  visibility: z.enum(JOB_VISIBILITIES).optional(),
  ...pagination,
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type ExploreQuery = z.infer<typeof exploreQuerySchema>;
export type MyJobsQuery = z.infer<typeof myJobsQuerySchema>;
export type DeleteJobQuery = z.infer<typeof deleteJobQuerySchema>;
