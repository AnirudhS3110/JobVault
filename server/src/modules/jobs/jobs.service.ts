import type { QueryFilter, Types } from 'mongoose';
import { AppError } from '../../utils/app-error.js';
import { Application, type ApplicationStatus } from '../applications/application.model.js';
import { User } from '../auth/user.model.js';
import { Job, type IJob, type JobDeletionReason, type JobVisibility } from './job.model.js';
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

/** The caller's own tracking record for a job. Computed per viewer; the Job never stores it. */
export interface JobApplicationSummary {
  id: string;
  status: ApplicationStatus;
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
  application: JobApplicationSummary | null;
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

/** The viewer's own Application for each job, keyed by job id. One indexed query for the page. */
async function loadApplicationSummaries(
  jobs: LeanJob[],
  viewerId: string,
): Promise<Map<string, JobApplicationSummary>> {
  const applications = await Application.find(
    { userId: viewerId, jobId: { $in: jobs.map((job) => job._id) } },
    'jobId status',
  ).lean<{ _id: Types.ObjectId; jobId: Types.ObjectId; status: ApplicationStatus }[]>();

  return new Map(
    applications.map((application) => [
      application.jobId.toString(),
      { id: application._id.toString(), status: application.status },
    ]),
  );
}

async function toJobViews(
  jobs: LeanJob[],
  viewerId: string,
  options: { includeDescription: boolean; applications?: Map<string, JobApplicationSummary> },
): Promise<JobView[]> {
  const [creators, applications] = await Promise.all([
    loadCreators(jobs),
    options.applications ?? loadApplicationSummaries(jobs, viewerId),
  ]);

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
      application: applications.get(job._id.toString()) ?? null,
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

/**
 * `options.id` lets a caller that must be idempotent (confirming an extraction) choose the id up
 * front: creating the same id twice fails with a duplicate-key error instead of a second Job.
 */
export async function createJob(
  userId: string,
  input: CreateJobInput,
  options: { id?: Types.ObjectId } = {},
): Promise<JobView> {
  const job = await Job.create({
    ...input,
    createdBy: userId,
    ...(options.id && { _id: options.id }),
  });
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

export type TrackedJobState = 'AVAILABLE' | 'HIDDEN_BY_POSTER' | 'REMOVED';

/** What a user sees for a job they track. `job` is set only when the viewer may see the job. */
export interface TrackedJob {
  availability: { state: TrackedJobState; reason: JobDeletionReason | null };
  job: JobView | null;
}

export interface TrackedApplicationRef {
  id: string;
  jobId: string;
  status: ApplicationStatus;
}

/**
 * Resolves, in at most two queries, what the viewer sees for each job they track. The normal
 * visibility rule applies (PUBLIC or created by the viewer): a PRIVATE job made by someone else is
 * HIDDEN_BY_POSTER and a soft-deleted job is REMOVED, and for both no job content is read or
 * returned. Holding an Application never grants access to a job.
 */
export async function resolveTrackedJobs(
  viewerId: string,
  tracked: TrackedApplicationRef[],
  options: { includeDescription: boolean },
): Promise<Map<string, TrackedJob>> {
  const jobIds = [...new Set(tracked.map((application) => application.jobId))];
  const visibleQuery = Job.find({
    _id: { $in: jobIds },
    deletedAt: null,
    $or: [{ visibility: 'PUBLIC' }, { createdBy: viewerId }],
  });
  if (!options.includeDescription) {
    visibleQuery.select('-description');
  }
  const visibleJobs = await visibleQuery.lean<LeanJob[]>();

  const summaries = new Map(
    tracked.map((application) => [
      application.jobId,
      { id: application.id, status: application.status },
    ]),
  );
  const views = await toJobViews(visibleJobs, viewerId, {
    includeDescription: options.includeDescription,
    applications: summaries,
  });

  const result = new Map<string, TrackedJob>(
    views.map((view) => [
      view.id,
      { availability: { state: 'AVAILABLE', reason: null }, job: view },
    ]),
  );

  // Only the fields that decide the state are read for the rest; their content is never loaded.
  const otherIds = jobIds.filter((id) => !result.has(id));
  if (otherIds.length > 0) {
    const others = await Job.find({ _id: { $in: otherIds } }, 'deletedAt deletionReason').lean<
      { _id: Types.ObjectId; deletedAt: Date | null; deletionReason: JobDeletionReason | null }[]
    >();
    for (const other of others) {
      result.set(
        other._id.toString(),
        other.deletedAt
          ? {
              availability: { state: 'REMOVED', reason: other.deletionReason },
              job: null,
            }
          : { availability: { state: 'HIDDEN_BY_POSTER', reason: null }, job: null },
      );
    }
  }

  // A job document that no longer exists at all (not possible in V1: jobs are only soft-deleted).
  for (const id of jobIds) {
    if (!result.has(id)) {
      result.set(id, { availability: { state: 'REMOVED', reason: null }, job: null });
    }
  }
  return result;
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

/** Soft delete: the document stays, but every query excludes it. The reason is stored with it. */
export async function deleteJob(
  userId: string,
  jobId: string,
  reason: JobDeletionReason = 'REMOVED_BY_CREATOR',
): Promise<void> {
  await assertCreator(userId, jobId);

  const deleted = await Job.findOneAndUpdate(
    { _id: jobId, createdBy: userId, deletedAt: null },
    { $set: { deletedAt: new Date(), deletionReason: reason } },
  ).lean();

  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Job not found');
  }
}
