
# JobVault — API Contracts

Base path: `/api`

All endpoints exchange JSON. Authentication (V1) uses a secure, HTTP-only session cookie; the authenticated user is always derived from the session, never from client-supplied IDs.

## 1. Response Envelope

Every response uses one of two shapes.

### Success

```json
{
  "success": true,
  "data": {}
}
```

- `data` holds the resource, list or result of the operation.
- HTTP status is 2xx.

### Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "email", "message": "Invalid email" }]
  }
}
```

- `code`: stable, machine-readable identifier in UPPER_SNAKE_CASE. Clients should branch on `code`, not `message`.
- `message`: human-readable summary.
- `details`: optional. Present only when extra context helps, such as per-field validation errors.
- HTTP status is 4xx or 5xx.
- Internal error details, stack traces and secrets are never included. Unexpected failures return `INTERNAL_SERVER_ERROR` with a generic message.

### Common error codes

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `VALIDATION_ERROR` | Request body, query or params failed Zod validation. `details` lists the issues. |
| 400 | `INVALID_JSON` | Request body is not valid JSON. |
| 401 | `UNAUTHORIZED` | Authentication required or session invalid. |
| 403 | `FORBIDDEN` | Authenticated but not allowed to access the resource. |
| 404 | `NOT_FOUND` | Route or resource does not exist (or is not visible to the user). |
| 413 | `PAYLOAD_TOO_LARGE` | Request body exceeds the size limit (1 MB). |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server error. |

Feature modules may add their own codes; they are documented with the endpoints that use them.

## 2. Endpoints

### Health

`GET /api/health` — public.

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptime": 12.34,
    "timestamp": "2026-12-15T10:00:00.000Z"
  }
}
```

- `uptime`: process uptime in seconds.
- `timestamp`: current server time, ISO 8601.

### Authentication

Sign-in uses Google OpenID Connect. A successful sign-in creates a server-side session stored in MongoDB. The browser receives only an opaque, HTTP-only cookie named `jobvault.sid` (`SameSite=Lax`, `Secure` in production, 7-day lifetime). The frontend must send requests with credentials (`withCredentials: true` in Axios).

The authenticated user is always derived from this session. Clients never send a user ID for authorization.

The public user object returned by the API:

```json
{
  "id": "665f1c2e9b1e8a0012345678",
  "email": "jane@example.com",
  "name": "Jane Doe",
  "profilePicture": "https://lh3.googleusercontent.com/...",
  "createdAt": "2026-12-15T10:00:00.000Z"
}
```

`profilePicture` may be `null`. The Google account ID is never exposed.

#### `GET /api/auth/google` — public

Starts sign-in. Responds `302` to Google's authorization endpoint. The frontend should navigate the browser here (a full page navigation, not an XHR request).

#### `GET /api/auth/google/callback` — public

Redirect URI registered with Google. Not called by the frontend directly.

- Success: creates the user on first login, starts a session and responds `302` to `CLIENT_URL`.
- Failure (access denied, invalid state, invalid token, unverified Google email): responds `302` to `CLIENT_URL/login?error=auth_failed`. These are browser redirects, not JSON responses.

#### `GET /api/auth/me` — requires authentication

```json
{ "success": true, "data": { "user": { "id": "...", "email": "...", "name": "...", "profilePicture": null, "createdAt": "..." } } }
```

Errors: `401 UNAUTHORIZED` when there is no valid session (including when the user no longer exists).

#### `POST /api/auth/logout` — public, idempotent

Destroys the session and clears the cookie.

```json
{ "success": true, "data": { "loggedOut": true } }
```

Uses `POST` so that a cross-site link cannot log a user out.

### Jobs

All job endpoints require a session (`401 UNAUTHORIZED` otherwise). The creator of a job is always the signed-in user; clients never send a creator id.

**Visibility rules**

- `PUBLIC` jobs are visible to every signed-in user. `PRIVATE` jobs are visible only to their creator.
- Soft-deleted jobs are treated as not existing, for everyone including the creator.
- Only the creator can edit or delete a job.
- A job the caller is not allowed to see returns `404 NOT_FOUND`, never `403`, so a private job's existence is not revealed. `403 FORBIDDEN` is returned only when the caller can see the job (it is `PUBLIC`) but did not create it, on `PATCH` and `DELETE`.

The job object:

```json
{
  "id": "665f1c2e9b1e8a0012345678",
  "title": "Backend Engineer",
  "company": "Acme",
  "description": "Build APIs",
  "sourceUrl": "https://example.com/jobs/1",
  "applicationUrl": "https://example.com/apply",
  "location": "Remote",
  "employmentType": "Full-time",
  "experience": "2+ years",
  "salary": "$100k",
  "internshipDuration": null,
  "skills": ["Node.js", "MongoDB"],
  "closingDate": "2027-01-31T00:00:00.000Z",
  "visibility": "PUBLIC",
  "createdBy": { "name": "Jane Doe", "profilePicture": "https://lh3.googleusercontent.com/..." },
  "isOwner": true,
  "createdAt": "2026-12-15T10:00:00.000Z",
  "updatedAt": "2026-12-15T10:00:00.000Z"
}
```

- Optional fields (`description`, `applicationUrl`, `location`, `employmentType`, `experience`, `salary`, `internshipDuration`, `closingDate`) are `null` when absent.
- `createdBy` holds the creator's display name and picture only (`profilePicture` may be `null`). It is `null` if the creator's account no longer exists. Email, Google id, user id and `deletedAt` are never returned.
- `isOwner` is `true` when the caller created the job; use it to show Edit/Delete.
- List endpoints omit `description`; fetch `GET /api/jobs/:id` for the full job.
- A job never contains any user's application status.

**Input rules** (create and update). Unknown fields are rejected with `400 VALIDATION_ERROR` (`createdBy`, `deletedAt`, `id`, timestamps cannot be set).

| Field | Rule |
|---|---|
| `title`, `company` | required on create; trimmed; 1–200 chars |
| `sourceUrl` | required on create; `http`/`https` URL, at most 2048 chars, no embedded credentials |
| `applicationUrl` | optional; same URL rule, or `null` / `""` for none |
| `description` | optional; at most 20000 chars |
| `location`, `experience`, `salary` | optional; at most 200 chars |
| `employmentType`, `internshipDuration` | optional; at most 100 chars; free text |
| `skills` | optional array, at most 30 items, each 1–50 chars; duplicates (case-insensitive) are dropped. Default `[]` |
| `closingDate` | optional; `YYYY-MM-DD` or ISO 8601 datetime with offset, or `null`. Past dates are allowed |
| `visibility` | `PUBLIC` or `PRIVATE`. **Defaults to `PRIVATE` on create** if omitted |

Optional text fields are trimmed and an empty string is stored as `null`. URL validation is syntactic only; nothing is fetched.

List responses share this shape:

```json
{
  "success": true,
  "data": {
    "jobs": [],
    "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
  }
}
```

Query parameters: `page` (integer >= 1, default 1), `limit` (integer 1–50, default 20), `q` (search text, at most 100 chars; blank is ignored). Invalid values return `400 VALIDATION_ERROR`. Results are newest first (`createdAt` descending, then id).

**Search (`q`).** The text is split on whitespace (first 5 terms). Every term must appear, case-insensitively and as a substring, in at least one of `title`, `company`, `location`, `skills` or `description`. Characters such as `+`, `(` and `.` are matched literally.

#### `POST /api/jobs`

Creates a job. Body: the fields above. Responds `201` with `{ "success": true, "data": { "job": { ... } } }`. Errors: `400 VALIDATION_ERROR`, `401`.

#### `GET /api/jobs` — Explore

`PUBLIC`, non-deleted jobs from all users, newest first. Query: `q`, `page`, `limit`. Never returns `PRIVATE` jobs, including the caller's own (use `/mine` for those).

#### `GET /api/jobs/mine` — My Contributions

The caller's own non-deleted jobs, both visibilities, newest first. Query: `q`, `page`, `limit`, and optional `visibility` (`PUBLIC` or `PRIVATE`).

#### `GET /api/jobs/:id`

Responds `200` with `{ "data": { "job": { ... } } }` including `description`. `:id` must be a 24-character hex id, else `400 VALIDATION_ERROR`. Errors: `404 NOT_FOUND` (missing, deleted, or private to someone else).

#### `PATCH /api/jobs/:id`

Partial update by the creator; send only the fields to change (at least one). `title`, `company`, `sourceUrl` and `visibility` cannot be set to `null`. The creator may change `visibility`. Sending `skills` replaces the whole list. Responds `200` with the updated job. Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### `DELETE /api/jobs/:id`

Soft-deletes the job (it is kept but no longer visible anywhere). Responds `200` with `{ "success": true, "data": { "deleted": true } }`. Deleting an already-deleted job returns `404 NOT_FOUND`. Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

Endpoints for applications, extraction and the dashboard will be documented here as each module is implemented.
