import type { QueryFilter, Types } from 'mongoose';
import { AppError } from '../../utils/app-error.js';
import { User } from '../auth/user.model.js';
import { Job, type IJob, type JobVisibility } from './job.model.js';
import type {
  CreateJobInput,
  ExploreQuery,
  MyJobsQuery,
  UpdateJobInput,
} from './jobs.validation.js';

const MAX_SEARCH_TERMS = 5;
const SEARCH_FIELDS = ['title', 'company', 'location', 'skills', 'description'] as const;

type LeanJob = IJob & { _id: Types.ObjectId };
type JobFilter = QueryFilter<IJob>;

export interface JobCreator {
  name: string;
  profilePicture: string | null;
}

/** What the API returns for a job. Never includes deletedAt, creator id, email or Google id. */
export interface JobView {
  id: string;
  title: string;
  company: string;
  description?: string | null;
  sourceUrl: string;
  applicationUrl: string | null;
  location: string | null;
  employmentType: string | null;
  experience: string | null;
  salary: string | null;
  internshipDuration: string | null;
  skills: string[];
  closingDate: Date | null;
  visibility: JobVisibility;
  createdBy: JobCreator | null;
  isOwner: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobListResult {
  jobs: JobView[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

// --- views ---------------------------------------------------------------------------------

async function loadCreators(jobs: LeanJob[]): Promise<Map<string, JobCreator>> {
  const ids = [...new Set(jobs.map((job) => job.createdBy.toString()))];
  const users = await User.find({ _id: { $in: ids } }, 'name profilePicture').lean();

  return new Map(
    users.map((user) => [
      user._id.toString(),
      { name: user.name, profilePicture: user.profilePicture },
    ]),
  );
}

async function toJobViews(
  jobs: LeanJob[],
  viewerId: string,
  options: { includeDescription: boolean },
): Promise<JobView[]> {
  const creators = await loadCreators(jobs);

  return jobs.map((job) => {
    const creatorId = job.createdBy.toString();
    return {
      id: job._id.toString(),
      title: job.title,
      company: job.company,
      ...(options.includeDescription && { description: job.description }),
      sourceUrl: job.sourceUrl,
      applicationUrl: job.applicationUrl,
      location: job.location,
      employmentType: job.employmentType,
      experience: job.experience,
      salary: job.salary,
      internshipDuration: job.internshipDuration,
      skills: job.skills,
      closingDate: job.closingDate,
      visibility: job.visibility,
      createdBy: creators.get(creatorId) ?? null,
      isOwner: creatorId === viewerId,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  });
}

async function toDetailView(job: LeanJob, viewerId: string): Promise<JobView> {
  const [view] = await toJobViews([job], viewerId, { includeDescription: true });
  if (!view) {
    throw new Error('Job view could not be built');
  }
  return view;
}

// --- search and pagination -------------------------------------------------------------------

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Every term must appear (case-insensitive substring) in at least one searchable field. */
function buildSearchFilter(q: string | undefined): JobFilter {
  const terms = (q ?? '').split(/\s+/).filter(Boolean).slice(0, MAX_SEARCH_TERMS);
  if (terms.length === 0) {
    return {};
  }

  return {
    $and: terms.map((term) => {
      const pattern = new RegExp(escapeRegExp(term), 'i');
      return { $or: SEARCH_FIELDS.map((field) => ({ [field]: pattern })) };
    }),
  };
}

async function listJobs(
  filter: JobFilter,
  viewerId: string,
  page: number,
  limit: number,
): Promise<JobListResult> {
  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .select('-description')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<LeanJob[]>(),
    Job.countDocuments(filter),
  ]);

  return {
    jobs: await toJobViews(jobs, viewerId, { includeDescription: false }),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

// --- queries -----------------------------------------------------------------------------------

export async function createJob(userId: string, input: CreateJobInput): Promise<JobView> {
  const job = await Job.create({ ...input, createdBy: userId });
  return toDetailView(job.toObject<LeanJob>(), userId);
}

/** Explore: PUBLIC, not deleted, newest first. PRIVATE jobs can never appear here. */
export async function listExploreJobs(userId: string, query: ExploreQuery): Promise<JobListResult> {
  const filter: JobFilter = {
    $and: [{ visibility: 'PUBLIC', deletedAt: null }, buildSearchFilter(query.q)],
  };
  return listJobs(filter, userId, query.page, query.limit);
}

/** My Contributions: the caller's own non-deleted jobs, any visibility. */
export async function listMyJobs(userId: string, query: MyJobsQuery): Promise<JobListResult> {
  const filter: JobFilter = {
    $and: [
      {
        createdBy: userId,
        deletedAt: null,
        ...(query.visibility && { visibility: query.visibility }),
      },
      buildSearchFilter(query.q),
    ],
  };
  return listJobs(filter, userId, query.page, query.limit);
}

/** A job is visible when it is PUBLIC or the viewer created it. Missing, deleted and hidden are all 404. */
export async function getJob(userId: string, jobId: string): Promise<JobView> {
  const job = await Job.findOne({
    _id: jobId,
    deletedAt: null,
    $or: [{ visibility: 'PUBLIC' }, { createdBy: userId }],
  }).lean<LeanJob>();

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Job not found');
  }
  return toDetailView(job, userId);
}

/**
 * Throws unless the job exists and the user created it. A non-creator gets 403 for a job they
 * can see (PUBLIC) and 404 for one they cannot, so private jobs never reveal their existence.
 */
async function assertCreator(userId: string, jobId: string): Promise<void> {
  const job = await Job.findOne({ _id: jobId, deletedAt: null }, 'createdBy visibility').lean<
    Pick<LeanJob, '_id' | 'createdBy' | 'visibility'>
  >();

  if (!job || (job.createdBy.toString() !== userId && job.visibility !== 'PUBLIC')) {
    throw new AppError(404, 'NOT_FOUND', 'Job not found');
  }
  if (job.createdBy.toString() !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the creator can modify this job');
  }
}

export async function updateJob(
  userId: string,
  jobId: string,
  input: UpdateJobInput,
): Promise<JobView> {
  await assertCreator(userId, jobId);

  // The filter repeats the ownership check so a concurrent delete cannot be bypassed.
  const updated = await Job.findOneAndUpdate(
    { _id: jobId, createdBy: userId, deletedAt: null },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  ).lean<LeanJob>();

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Job not found');
  }
  return toDetailView(updated, userId);
}

/** Soft delete: the document stays, but every query excludes it. */
export async function deleteJob(userId: string, jobId: string): Promise<void> {
  await assertCreator(userId, jobId);

  const deleted = await Job.findOneAndUpdate(
    { _id: jobId, createdBy: userId, deletedAt: null },
    { $set: { deletedAt: new Date() } },
  ).lean();

  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Job not found');
  }
}
