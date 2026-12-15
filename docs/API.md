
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

Endpoints for authentication, jobs, applications, extraction and the dashboard will be documented here as each module is implemented.
