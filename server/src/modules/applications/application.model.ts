import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const APPLICATION_STATUSES = [
  'SAVED',
  'APPLIED',
  'ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** One user's tracking record for one shared job. The Job itself never holds status. */
export interface IApplication {
  userId: Types.ObjectId;
  jobId: Types.ObjectId;
  status: ApplicationStatus;
  savedAt: Date;
  appliedAt: Date | null;
  statusUpdatedAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ApplicationDocument = HydratedDocument<IApplication>;

const applicationSchema = new Schema<IApplication>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    status: { type: String, enum: APPLICATION_STATUSES, required: true, default: 'SAVED' },
    savedAt: { type: Date, required: true, default: Date.now },
    appliedAt: { type: Date, default: null },
    statusUpdatedAt: { type: Date, required: true, default: Date.now },
    notes: { type: String, default: null },
  },
  { timestamps: true },
);

// A user can track a job only once. Also serves "does this user track these jobs?" lookups.
applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });
// The tracker list: one user's records, most recently changed first (`_id` is the tie-breaker).
applicationSchema.index({ userId: 1, statusUpdatedAt: -1, _id: -1 });

export const Application = model<IApplication>('Application', applicationSchema);
