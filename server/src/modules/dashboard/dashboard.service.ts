import { Types } from 'mongoose';
import {
  Application,
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../applications/application.model.js';
import { Job } from '../jobs/job.model.js';

export type StatusBreakdown = Record<ApplicationStatus, number>;

/** The caller's own numbers. Derived from their records on every request; nothing is stored. */
export interface DashboardView {
  counts: {
    /** Records whose status is SAVED. */
    saved: number;
    /** Records that moved past bookmarking: every status except SAVED. */
    applications: number;
    /** Records whose status is INTERVIEW right now (no status history is kept). */
    interviews: number;
    /** The caller's non-deleted jobs, PUBLIC and PRIVATE. */
    jobsContributed: number;
  };
  applicationsByStatus: StatusBreakdown;
}

interface StatusCount {
  _id: ApplicationStatus;
  count: number;
}

async function countByStatus(userId: string): Promise<StatusBreakdown> {
  // aggregate() does not cast values to the schema type, so the id is converted by hand.
  const rows = await Application.aggregate<StatusCount>([
    { $match: { userId: new Types.ObjectId(userId) } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const breakdown = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, 0]),
  ) as StatusBreakdown;
  for (const row of rows) {
    breakdown[row._id] = row.count;
  }
  return breakdown;
}

/**
 * Counts every application the user owns, whatever its job's current availability: the numbers
 * match the cards on their tracker, and no job content is read. Jobs contributed uses the same
 * filter as My Contributions.
 */
export async function getDashboard(userId: string): Promise<DashboardView> {
  const [applicationsByStatus, jobsContributed] = await Promise.all([
    countByStatus(userId),
    Job.countDocuments({ createdBy: userId, deletedAt: null }),
  ]);

  const saved = applicationsByStatus.SAVED;
  const total = Object.values(applicationsByStatus).reduce((sum, count) => sum + count, 0);

  return {
    counts: {
      saved,
      applications: total - saved,
      interviews: applicationsByStatus.INTERVIEW,
      jobsContributed,
    },
    applicationsByStatus,
  };
}
