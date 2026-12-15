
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

## 8. Implementation status (as built; verified against the model files)

Sections 1 to 7 are the design. This section records what the code actually does, where it adds to or details the design. Models are in `server/src/modules/<feature>/*.model.ts`; every model uses `timestamps: true` for `createdAt` and `updatedAt`.

### User (`users`) — implemented
- Matches section 1. `googleId` and `email` are required and carry unique indexes; `email` is lowercased and trimmed, `name` is trimmed, `profilePicture` defaults to `null`.
- If Google supplies no name, the part of the email before `@` is stored. Name, email and picture are not refreshed on later logins.

### Job (`jobs`) — implemented
- Matches section 2 plus the added `deletionReason`. Required: `title`, `company`, `sourceUrl`, `visibility`, `createdBy`. `title`, `company` and `sourceUrl` are trimmed. Defaults: `null` for `description`, `applicationUrl`, `location`, `employmentType`, `experience`, `salary`, `internshipDuration`, `closingDate`, `deletedAt` and `deletionReason`; `[]` for `skills`. The schema has no default for `visibility`; the API defaults it to `PRIVATE` on create (validation layer), and length and URL rules also live in the validation layer, not the schema.
- `deletionReason` is `FAKE_OR_MISLEADING` or `REMOVED_BY_CREATOR`; the API sets it together with `deletedAt` and never changes it afterwards.
- Indexes: `{ visibility, deletedAt, createdAt: -1, _id: -1 }` (Explore) and `{ createdBy, deletedAt, createdAt: -1, _id: -1 }` (My Contributions). There is no text index; keyword search is a case-insensitive substring match.

### Application (`applications`) — implemented
- Matches section 3. Required: `userId`, `jobId`. `status` defaults to `SAVED`; `savedAt` and `statusUpdatedAt` default to the current time; `appliedAt` and `notes` default to `null`.
- Indexes: **unique** `{ userId, jobId }`, and `{ userId, statusUpdatedAt: -1, _id: -1 }` for the tracker list (an addition to the design).
- Lifecycle: created `SAVED` by bookmarking; `status` may move between any two statuses; `statusUpdatedAt` changes only when `status` changes; the first change to `APPLIED` with no `appliedAt` stamps it; `savedAt` never changes; hard-deleted when the user removes it. It is never touched when its job is made PRIVATE or soft-deleted.

### Other collections
- `sessions`: created and indexed (TTL index on `expires`) by `connect-mongo`; there is no Mongoose model. Each document is keyed by the opaque session id and holds the cookie settings and the Passport user id (and, while a sign-in is in progress, the OpenID Connect state and nonce); the lifetime is 7 days.
- `ExtractionTask` (section 4): implemented, see below. `Community` and `CommunityMembership`: V2, not to be implemented.

### Relationships (references only; no cascades)
- `Job.createdBy` -> `User`; `Application.userId` -> `User`; `Application.jobId` -> `Job`. Nothing is deleted or updated automatically when a referenced document changes: soft-deleting a Job leaves its Applications, and there is no user deletion.