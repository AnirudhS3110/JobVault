import type { QueryFilter, Types } from 'mongoose';
import { AppError } from '../../utils/app-error.js';
import { getJob, resolveTrackedJobs, type JobView, type TrackedJob } from '../jobs/jobs.service.js';
import { Application, type IApplication } from './application.model.js';
import type {
  CreateApplicationInput,
  ListApplicationsQuery,
  UpdateApplicationInput,
} from './applications.validation.js';

type LeanApplication = IApplication & { _id: Types.ObjectId };

/** What the API returns for an application. Never includes the user id. */
export interface ApplicationView {
  id: string;
  jobId: string;
  status: IApplication['status'];
  savedAt: Date;
  appliedAt: Date | null;
  statusUpdatedAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  availability: TrackedJob['availability'];
  job: JobView | null;
}

export interface ApplicationListResult {
  applications: ApplicationView[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

function notFound(): AppError {
  return new AppError(404, 'NOT_FOUND', 'Application not found');
}

// --- views ---------------------------------------------------------------------------------

/** Pairs each application with what its owner currently sees for the job (one batch). */
async function toApplicationViews(
  applications: LeanApplication[],
  userId: string,
  options: { includeDescription: boolean },
): Promise<ApplicationView[]> {
  const tracked = await resolveTrackedJobs(
    userId,
    applications.map((application) => ({
      id: application._id.toString(),
      jobId: application.jobId.toString(),
      status: application.status,
    })),
    options,
  );

  return applications.map((application) => {
    const resolved = tracked.get(application.jobId.toString());
    if (!resolved) {
      throw new Error('Tracked job was not resolved');
    }
    return {
      id: application._id.toString(),
      jobId: application.jobId.toString(),
      status: application.status,
      savedAt: application.savedAt,
      appliedAt: application.appliedAt,
      statusUpdatedAt: application.statusUpdatedAt,
      notes: application.notes,
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
      availability: resolved.availability,
      job: resolved.job,
    };
  });
}

async function toDetailView(application: LeanApplication, userId: string): Promise<ApplicationView> {
  const [view] = await toApplicationViews([application], userId, { includeDescription: true });
  if (!view) {
    throw new Error('Application view could not be built');
  }
  return view;
}

// --- queries -------------------------------------------------------------------------------

/**
 * Bookmarks a job: creates the caller's SAVED application. The job must be visible to the caller
 * under the normal Jobs rules, so this can never reveal or grant access to a hidden job. Saving a
 * job that is already tracked changes nothing and returns the existing record (`created: false`).
 */
export async function createApplication(
  userId: string,
  input: CreateApplicationInput,
): Promise<{ application: ApplicationView; created: boolean }> {
  await getJob(userId, input.jobId); // 404 when missing, deleted or private to someone else

  const filter = { userId, jobId: input.jobId };
  const now = new Date();
  let created = false;
  try {
    // One atomic upsert: concurrent saves cannot create two records, and an existing record is
    // left untouched (timestamps are set by hand so a repeat save does not bump `updatedAt`).
    const result = await Application.updateOne(
      filter,
      {
        $setOnInsert: {
          status: 'SAVED',
          savedAt: now,
          statusUpdatedAt: now,
          appliedAt: null,
          notes: null,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true, timestamps: false },
    );
    created = result.upsertedCount === 1;
  } catch (err) {
    // Two upserts racing each other: the loser hits the unique index. The record exists.
    if (!isDuplicateKeyError(err)) {
      throw err;
    }
  }

  const application = await Application.findOne(filter).lean<LeanApplication>();
  if (!application) {
    throw new Error('Application missing after save');
  }
  return { application: await toDetailView(application, userId), created };
}

/** The caller's tracker, most recently changed first. Other users' records are never matched. */
export async function listApplications(
  userId: string,
  query: ListApplicationsQuery,
): Promise<ApplicationListResult> {
  const filter: QueryFilter<IApplication> = {
    userId,
    ...(query.status && { status: query.status }),
  };

  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ statusUpdatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean<LeanApplication[]>(),
    Application.countDocuments(filter),
  ]);

  return {
    applications: await toApplicationViews(applications, userId, { includeDescription: false }),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

/** Someone else's record is indistinguishable from a missing one: always 404. */
async function findOwned(userId: string, applicationId: string): Promise<LeanApplication> {
  const application = await Application.findOne({
    _id: applicationId,
    userId,
  }).lean<LeanApplication>();

  if (!application) {
    throw notFound();
  }
  return application;
}

export async function getApplication(userId: string, applicationId: string): Promise<ApplicationView> {
  return toDetailView(await findOwned(userId, applicationId), userId);
}

/**
 * Changes only what the caller sent. `statusUpdatedAt` moves when the status really changes, and
 * the first move to APPLIED stamps `appliedAt` unless the caller supplied it.
 */
export async function updateApplication(
  userId: string,
  applicationId: string,
  input: UpdateApplicationInput,
): Promise<ApplicationView> {
  const current = await findOwned(userId, applicationId);
  const now = new Date();
  const changes: Partial<Pick<IApplication, 'status' | 'statusUpdatedAt' | 'appliedAt' | 'notes'>> =
    {};

  if (input.notes !== undefined) {
    changes.notes = input.notes;
  }
  if (input.appliedAt !== undefined) {
    changes.appliedAt = input.appliedAt;
  }
  if (input.status !== undefined && input.status !== current.status) {
    changes.status = input.status;
    changes.statusUpdatedAt = now;
    if (input.status === 'APPLIED' && current.appliedAt === null && input.appliedAt === undefined) {
      changes.appliedAt = now;
    }
  }

  if (Object.keys(changes).length === 0) {
    return toDetailView(current, userId);
  }

  // The filter repeats the ownership check, so a record can never be written for another user.
  const updated = await Application.findOneAndUpdate(
    { _id: applicationId, userId },
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  ).lean<LeanApplication>();

  if (!updated) {
    throw notFound();
  }
  return toDetailView(updated, userId);
}

/** Removes the caller's own record, whatever its status. The shared job is untouched. */
export async function deleteApplication(userId: string, applicationId: string): Promise<void> {
  const result = await Application.deleteOne({ _id: applicationId, userId });
  if (result.deletedCount === 0) {
    throw notFound();
  }
}
