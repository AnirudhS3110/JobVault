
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

Endpoints for jobs, applications, extraction and the dashboard will be documented here as each module is implemented.
