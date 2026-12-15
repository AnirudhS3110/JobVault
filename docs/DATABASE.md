
# JobVault — Database Design

Database: MongoDB
ODM: Mongoose

## 1. User

Represents an authenticated JobVault user.

Fields:
- _id
- googleId: string (unique)
- email: string (unique)
- name: string
- profilePicture: string | null
- createdAt
- updatedAt

Google account identity is used for authentication.

## 2. Job

Represents a shared job opportunity.

Fields:
- _id
- title: string
- company: string
- description: string | null
- sourceUrl: string
- applicationUrl: string | null
- location: string | null
- employmentType: string | null
- experience: string | null
- salary: string | null
- internshipDuration: string | null
- skills: string[]
- closingDate: Date | null
- visibility: PUBLIC | PRIVATE
- createdBy: ObjectId -> User
- createdAt
- updatedAt
- deletedAt: Date | null
- deletionReason: FAKE_OR_MISLEADING | REMOVED_BY_CREATOR | null

A Job contains opportunity information, not an individual user's application progress.

`deletionReason` is `null` until the creator deletes the job; it is then set together with `deletedAt` and never changes. It lets users who tracked the job be told whether the creator marked it as fake or misleading, or simply removed it. A job made PRIVATE has no reason field: for someone who is not its creator, a PRIVATE job they track can only have been withdrawn.

## 3. Application

Represents an individual user's relationship with a job.

Fields:
- _id
- userId: ObjectId -> User
- jobId: ObjectId -> Job
- status: SAVED | APPLIED | ASSESSMENT | INTERVIEW | OFFER | REJECTED | WITHDRAWN
- savedAt: Date
- appliedAt: Date | null
- statusUpdatedAt: Date
- notes: string | null
- createdAt
- updatedAt

Create a unique compound index on:
(userId, jobId)

This prevents a user from creating duplicate tracking records for the same job.

Bookmarking creates an Application record with status SAVED.

Updating the status changes the user's Application record only.

Multiple users can track the same Job independently.

Implementation notes:
- `savedAt` and `statusUpdatedAt` default to the creation time. `statusUpdatedAt` changes only when the status value really changes. `savedAt` never changes.
- Besides the unique `(userId, jobId)` index, `(userId, statusUpdatedAt desc, _id desc)` serves the tracker list.
- An Application is never deleted when its Job is made PRIVATE or soft-deleted. It keeps the user's status, notes and dates. The owner is shown the job's availability (available, hidden by the poster, or removed with the reason from `Job.deletionReason`), computed when the record is read. Holding an Application does not grant access to a Job: visibility rules (section 6) are unchanged.
- Deleting an Application (un-bookmarking) is a hard delete of that user's own record.

## 4. ExtractionTask

Represents a background URL extraction operation.

Fields:
- _id
- userId: ObjectId -> User
- sourceUrl: string
- status: QUEUED | PROCESSING | COMPLETED | FAILED
- stage: string
- extractedData: object | null
- errorMessage: string | null
- createdAt
- updatedAt
- expiresAt: Date | null

Extraction results are temporary until the user confirms and saves the job.

Do not store secrets or raw API keys in this collection.

## 5. Relationships

User -> Job:
One user can contribute many jobs.

User -> Application:
One user can have many application records.

Job -> Application:
One job can be tracked by many users.

User -> ExtractionTask:
One user can submit many extraction tasks.

## 6. Important Business Rules

- Only the creator can edit or delete their own job.
- PRIVATE jobs are visible only to their creator.
- PUBLIC jobs are visible to authenticated users.
- A user's application status is never stored on the Job document.
- A user can have only one Application record per Job.
- Deleting or removing a job must not accidentally expose private data.
- Dashboard counts must be calculated from the relevant records.
- Use appropriate indexes for common lookups and searches.

## 7. Future Changes

V2 may introduce:
- Community
- CommunityMembership
- COMMUNITY job visibility
- Community roles and permissions

Do not implement these collections in V1.