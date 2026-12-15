# JobVault — Project Status (Handoff)

Last verified: 2026-12-15, against the working tree on branch `main`.

Read this together with `CLAUDE.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/DECISIONS.md` and `docs/KNOWN_ISSUES.md`. `CLAUDE.md` and the four product docs remain the source of truth; this file records what is actually built.

## 1. Project overview

JobVault is a community-powered job opportunity organizer and application tracker. Users submit job URLs (later, with automated extraction), review and publish opportunities publicly or keep them private, explore public jobs, bookmark them, and track their own applications. See `docs/PRD.md`.

Backend-first development order (from `CLAUDE.md`):

1. Project foundation — **done**
2. Google authentication — **done (real Google sign-in not yet manually verified)**
3. Job management — **done (implemented and tested, not yet committed; see §2)**
4. Bookmarks and application tracking — **next**
5. Background extraction worker
6. Dashboard and testing
7. Frontend implementation

Working rules from `CLAUDE.md`: explain a plan before significant changes, implement incrementally, wait for approval before each major feature, add tests, report verification honestly, do not modify unrelated files, use conventional commits.

Only the `server/` directory has been built. `client/` is the untouched Vite + React scaffold.

## 2. Git status

Branch: `main`. Everything described in this document is committed. Commits, oldest first:

```
d497706 initial
c614766 docs: add project instructions and product, architecture and database docs
64bc4d0 chore: scaffold Express and TypeScript backend foundation
ffafe34 docs: document API response envelope and health endpoint
7685d6d feat: implement Google authentication
(next)  docs: document authentication implementation   <- API.md auth endpoints and the three handoff docs; run `git log` for its hash
```

**Uncommitted (Jobs milestone):** the working tree contains the whole Jobs module (new files under `server/src/modules/jobs/` and `server/src/test/auth.ts`; modified `server/src/app.ts`, `server/src/server.ts`, `server/src/modules/auth/auth.flow.test.ts`) plus updates to `docs/API.md` and the handoff docs. Nothing has been committed for it; commit only when the user asks (suggested split: `feat:` for code and tests, `docs:` for documentation, as for auth).

`7685d6d` contains the whole authentication module and its supporting changes (23 files under `server/`). Commits from `7685d6d` onward have no `Co-Authored-By` trailer, at the user's request (the earlier three do). Nothing has been pushed: `origin` is the user's GitHub repository (`AnirudhS3110/JobVault`) and local `main` is ahead of `origin/main`. Run `git status` to confirm the working tree is clean before starting new work.

`server/.env` does not exist. It is git-ignored (`server/.gitignore`), as are `server/dist` and `server/node_modules`. There is no `.gitattributes`, so git prints LF→CRLF warnings on Windows; this is harmless.

## 3. Completed work

### 3.1 Backend foundation (committed in `64bc4d0`, extended by auth in `7685d6d`)

- Express 5 + TypeScript (strict) + ESM (`"type": "module"`, `NodeNext`; relative imports use a `.js` suffix).
- `server/src/app.ts` builds the Express app via `createApp()`. `server/src/server.ts` connects to MongoDB, then starts listening, with graceful SIGINT/SIGTERM shutdown.
- Env validation with Zod (`server/src/config/env.ts`), failing fast with a readable message.
- Centralized error handling and 404 handler (`server/src/middlewares/error.middleware.ts`), request logging with morgan, `helmet`, CORS restricted to `CLIENT_URL` with credentials, JSON body limit 1 MB.
- `GET /api/health`.
- ESLint (type-aware `typescript-eslint`), Vitest + Supertest tests.

### 3.2 Google authentication (committed in `7685d6d`)

Implemented and covered by automated tests. The real Google round trip has **not** been exercised (see `docs/KNOWN_ISSUES.md`).

### 3.3 Jobs module (implemented, uncommitted)

Manual job management in `server/src/modules/jobs/`: create, get, edit (including visibility), soft delete, Explore (PUBLIC, newest first, keyword search, page/limit pagination) and My Contributions. Visibility and ownership are enforced in the service layer; the creator always comes from the session. Design choices and their reasons are in `docs/DECISIONS.md` section H; limitations in `docs/KNOWN_ISSUES.md`. Covered by 103 automated tests; not exercised against Atlas or with a real Google sign-in.

## 4. Current backend directory structure

Excluding `node_modules/` and `dist/`:

```
server/
  .env.example                 variable names with placeholder values
  .gitignore                   node_modules, dist, coverage, *.log, .env, .env.*, !.env.example
  eslint.config.js             flat config; type-aware rules on src/**/*.ts
  package.json / package-lock.json
  tsconfig.json                strict, NodeNext, ES2023, rootDir src, outDir dist
  tsconfig.build.json          excludes src/**/*.test.ts and src/test
  vitest.config.ts             setupFiles: ./src/test/setup-env.ts, hookTimeout 120000
  src/
    app.ts                     createApp(): middleware order and route mounting
    server.ts                  entry point: connect DB, listen, graceful shutdown
    app.test.ts                health + error-handling tests
    config/
      env.ts                   Zod-validated, frozen `env`
      database.ts              connectDatabase(uri) / disconnectDatabase()
      session.ts               express-session + connect-mongo; SESSION_COOKIE_NAME / SESSION_COOKIE_OPTIONS
    middlewares/
      error.middleware.ts      notFoundHandler, errorHandler
      request-logger.middleware.ts   morgan ('combined' in production, 'dev' otherwise, skipped in test)
      require-auth.middleware.ts     requireAuth (401 UNAUTHORIZED)
    modules/
      health/
        health.routes.ts
        health.controller.ts
      jobs/
        job.model.ts           Job schema (IJob, JobDocument, JOB_VISIBILITIES) and its two indexes
        jobs.validation.ts     Zod schemas: create, update, :id param, explore and my-jobs queries
        jobs.service.ts        createJob, listExploreJobs, listMyJobs, getJob, updateJob, deleteJob; JobView
        jobs.controller.ts     thin handlers; current user taken from req.user
        jobs.routes.ts         jobsRouter (requireAuth on the whole router)
        job.model.test.ts      9 tests
        jobs.validation.test.ts   35 tests
        jobs.service.test.ts   36 tests
        jobs.routes.test.ts    23 tests (real sessions, two users)
      auth/
        user.model.ts          User schema (IUser, UserDocument)
        auth.validation.ts     Zod schema for Google ID-token claims; parseGoogleClaims()
        auth.service.ts        findOrCreateGoogleUser, findUserById, toPublicUser, PublicUser
        auth.passport.ts       OIDC strategy, serialize/deserialize, authenticateGoogleUser()
        auth.controller.ts     startGoogleLogin, handleGoogleCallback, getCurrentUser, logout
        auth.routes.ts         authRouter
        auth.service.test.ts   10 tests
        auth.routes.test.ts    5 tests (real strategy; no network)
        auth.flow.test.ts      6 tests (fake strategy standing in for Google)
    test/
      auth.ts                  fake Google strategy + loginAgent(app, claims): a supertest agent with a real session
      setup-env.ts             sets non-secret test env values before app code loads
      database.ts              startTestDatabase / stopTestDatabase / clearTestDatabase
    types/
      express.d.ts             augments Express.User with PublicUser
    utils/
      app-error.ts             AppError(statusCode, code, message, details?)
```

Not present yet (documented in `docs/ARCHITECTURE.md` as planned): `modules/applications`, `modules/extraction`, `modules/dashboard`, `workers/`. Empty placeholder folders are deliberately not created.

## 5. Implemented API endpoints

All JSON responses use the envelope in `docs/API.md`: success `{ "success": true, "data": ... }`, error `{ "success": false, "error": { "code", "message", "details?" } }`.

| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/api/health` | public | 200 `{ success, data: { status: "ok", uptime, timestamp } }`. Does not check the database. |
| GET | `/api/auth/google` | public | 302 to Google's authorization endpoint (`response_type=code`, `scope=openid profile email`, `state`, `nonce`). Must be a full browser navigation. |
| GET | `/api/auth/google/callback` | public | Google redirect target. Success: creates or finds the user, starts a session, 302 to `CLIENT_URL`. Any failure (denied access, bad state, invalid token, unverified email, email conflict): 302 to `CLIENT_URL/login?error=auth_failed`. Not JSON. |
| GET | `/api/auth/me` | session | 200 `{ data: { user } }`; 401 `UNAUTHORIZED` if no valid session. |
| POST | `/api/auth/logout` | public, idempotent | Destroys the stored session, clears the cookie, 200 `{ data: { loggedOut: true } }` (also 200 when nobody is signed in). |

Jobs (all require a session; full contracts in `docs/API.md`):

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/jobs` | Create a job owned by the caller; `visibility` defaults to `PRIVATE`. 201 `{ data: { job } }` |
| GET | `/api/jobs` | Explore: PUBLIC, non-deleted jobs, newest first. Query `q`, `page`, `limit`. List items omit `description` |
| GET | `/api/jobs/mine` | My Contributions: caller's non-deleted jobs, both visibilities. Query `q`, `visibility`, `page`, `limit` |
| GET | `/api/jobs/:id` | Full job. 404 if missing, deleted, or private to someone else |
| PATCH | `/api/jobs/:id` | Creator only; partial update, may change visibility. 403 for a non-creator on a PUBLIC job, 404 on a hidden one |
| DELETE | `/api/jobs/:id` | Creator only; soft delete (`deletedAt`). 200 `{ data: { deleted: true } }` |

Job responses include `createdBy: { name, profilePicture }` and `isOwner`; never `deletedAt`, the creator's id, email or Google id.

Any other route returns 404 `NOT_FOUND`. Malformed JSON returns 400 `INVALID_JSON`; oversized body 413 `PAYLOAD_TOO_LARGE`; Zod errors 400 `VALIDATION_ERROR`; unexpected errors 500 `INTERNAL_SERVER_ERROR` with a generic message (no stack or internals returned).

Public user object (`PublicUser`, `server/src/modules/auth/auth.service.ts`): `id`, `email`, `name`, `profilePicture` (string or null), `createdAt`. The Google account ID is never returned.

## 6. Authentication flow

1. Frontend navigates the browser to `GET /api/auth/google`. `passport-openidconnect` stores `state` and a `nonce` in the session and redirects to Google.
2. Google redirects to `GOOGLE_CALLBACK_URL` (`/api/auth/google/callback`) with a code. The strategy checks `state`, exchanges the code for tokens at Google's token endpoint, and validates the ID token's issuer, audience, expiry and nonce.
3. The strategy's verify callback (5 arguments, so the userinfo endpoint is **not** called) receives the ID token. `authenticateGoogleUser()` (`auth.passport.ts`) decodes the payload, validates it with Zod (`sub`, `email`, `email_verified`, optional `name`, `picture`) and calls `findOrCreateGoogleUser()`.
4. `findOrCreateGoogleUser()` (`auth.service.ts`): rejects `email_verified: false` (403 `EMAIL_NOT_VERIFIED`); looks the user up by `googleId`; otherwise creates it. A duplicate-key race re-reads by `googleId`; a duplicate email under a different `googleId` yields 409 `EMAIL_ALREADY_REGISTERED`.
5. The callback controller (`auth.controller.ts`) uses a custom `passport.authenticate` callback. On error or no user it logs a warning (message only) and redirects to `CLIENT_URL/login?error=auth_failed`. On success it calls `req.logIn(user)` (Passport 0.7 regenerates the session ID) and redirects to `CLIENT_URL`.
6. On later requests `passport.session()` reads the user ID from the session and `deserializeUser` loads the user from MongoDB on every request that carries a session. If the user is missing or the ID is malformed, the session is treated as unauthenticated.
7. Logout: `req.logout()`, then `req.session.destroy()`, then `res.clearCookie` with the same options used to set it.

Display name fallback: if Google supplies no `name`, the part of the email before `@` is used. Name, email and picture are **not** refreshed on later logins.

## 7. Session management

Implemented in `server/src/config/session.ts`:

- `express-session` with a `connect-mongo` store using the existing Mongoose connection's driver client (`mongoose.connection.getClient()`), so `createApp()` requires an established connection. connect-mongo manages the `sessions` collection itself; there is no Mongoose model for it.
- Cookie name `jobvault.sid`; `httpOnly: true`; `sameSite: 'lax'`; `secure: true` only when `NODE_ENV=production`; `maxAge` 7 days; store `ttl` 7 days. `resave: false`, `saveUninitialized: false`.
- Signed with `SESSION_SECRET`.
- `trust proxy` is set to `1` in production only (`app.ts`).
- The session stores only the user's ID (`serializeUser`).
- Middleware order in `createApp()`: helmet, CORS, request logger, `express.json`, session, passport initialize, passport session, routes, 404, error handler.

## 8. Database models and relationships implemented

Two Mongoose models exist: **User** (`server/src/modules/auth/user.model.ts`, collection `users`) and **Job** (`server/src/modules/jobs/job.model.ts`, collection `jobs`, described after the User table).

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `googleId` | String | required, unique index |
| `email` | String | required, unique index, lowercased, trimmed |
| `name` | String | required, trimmed |
| `profilePicture` | String or null | default `null` |
| `createdAt`, `updatedAt` | Date | from `timestamps: true` |

This matches `docs/DATABASE.md` §1; `lowercase`/`trim` on email and the name fallback are additions.

`sessions` is a connect-mongo-managed collection (not part of `docs/DATABASE.md`).

**Job** matches `docs/DATABASE.md` §2: `title`, `company`, `sourceUrl`, `visibility` (`PUBLIC`|`PRIVATE`) and `createdBy` (ObjectId ref `User`) are required; `description`, `applicationUrl`, `location`, `employmentType`, `experience`, `salary`, `internshipDuration`, `closingDate` and `deletedAt` default to `null`; `skills` defaults to `[]`; timestamps from `timestamps: true`. It holds no application status. Indexes (built by `Job.init()`, called in `server.ts` before listening):

- `{ visibility: 1, deletedAt: 1, createdAt: -1, _id: -1 }` for Explore.
- `{ createdBy: 1, deletedAt: 1, createdAt: -1, _id: -1 }` for My Contributions.

There is no text index: keyword search is a case-insensitive substring match (see `docs/DECISIONS.md` H3). Application-level limits (lengths, URL rules) live in Zod, not in the schema.

Relationship: `Job.createdBy` -> `User`. **Not implemented:** `Application`, `ExtractionTask` (specified in `docs/DATABASE.md` §3–§4).

## 9. Dependencies currently installed (`server/package.json`)

Runtime:

| Package | Purpose |
|---|---|
| `express` ^5.3.0 | HTTP framework |
| `mongoose` ^9.13.5 | MongoDB ODM and connection |
| `zod` ^4.6.7 | Env and external-input validation |
| `dotenv` ^18.0.10 | Loads `server/.env` |
| `cors` ^2.8.6 | CORS restricted to `CLIENT_URL`, credentials on |
| `helmet` ^9.0.0 | Security headers |
| `morgan` ^1.12.1 | HTTP request logging |
| `passport` ^0.7.0 | Authentication framework |
| `passport-openidconnect` ^0.1.2 | Google OpenID Connect strategy |
| `express-session` ^1.19.0 | Server-side sessions |
| `connect-mongo` ^6.0.0 | MongoDB session store |

Dev: `typescript` ~6.0.3, `tsx`, `vitest` ^5.1.2, `supertest`, `mongodb-memory-server` ^12.0.0, `eslint` ^10, `@eslint/js`, `typescript-eslint` ^8.76, `globals`, and `@types/*` for node, express, cors, morgan, passport, passport-openidconnect, express-session, supertest.

Environment: Node v26.15.0, npm 11.21.3.

Deliberately **not** installed (belong to later modules): Redis/BullMQ, Playwright, Gemini SDK, any rate limiter, bcrypt, jsonwebtoken.

Scripts (`server/package.json`): `dev` (`tsx watch src/server.ts`), `build` (`tsc -p tsconfig.build.json`), `start` (`node dist/server.js`), `typecheck` (`tsc --noEmit`), `lint` (`eslint .`), `test` (`vitest run`).

## 10. Environment variables required

Validated in `server/src/config/env.ts`. Names and defaults only; never commit real values. Copy `server/.env.example` to `server/.env`.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development`, `production` or `test` |
| `PORT` | no | `5000` | |
| `CLIENT_URL` | no | `http://localhost:5173` | CORS origin and post-login redirect base; no trailing slash |
| `MONGODB_URI` | **yes** | none | Atlas connection string; also hosts sessions |
| `SESSION_SECRET` | **yes** | none | at least 32 characters |
| `GOOGLE_CLIENT_ID` | **yes** | none | Google OAuth web client |
| `GOOGLE_CLIENT_SECRET` | **yes** | none | |
| `GOOGLE_CALLBACK_URL` | no | `http://localhost:5000/api/auth/google/callback` | must exactly match an authorized redirect URI in Google Cloud |

Tests set non-secret placeholder values themselves in `server/src/test/setup-env.ts`.

## 11. Test coverage and latest verification

Run from `server/` on 2026-12-15 after the Jobs milestone, from a clean state (`dist` removed first):

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm run build` | exit 0 |
| `npm test` | 8 files, **129 tests passed** (26 from before the Jobs milestone, 103 new) |

Tests (use Vitest, Supertest, and a real in-memory MongoDB via `mongodb-memory-server`):

- `src/app.test.ts` (5): health 200; 404 envelope; malformed JSON 400; `AppError` mapping; no leaked internals on 500.
- `src/modules/auth/auth.service.test.ts` (10): create on first login; no duplicates on re-login; concurrent first logins create one user; unverified email rejected; null picture and name fallback; email reuse by a different Google account rejected (409); `toPublicUser` omits `googleId`; claim parsing (valid, malformed token, missing or invalid claims).
- `src/modules/auth/auth.routes.test.ts` (5): redirect to Google has correct client id, redirect URI, scope, state and nonce; denied access redirects to the failure URL; forged `state` redirects to the failure URL; `/me` 401 without a session; logout without a session returns 200.
- `src/modules/auth/auth.flow.test.ts` (6): a fake strategy (now in `src/test/auth.ts`) replaces Google. Successful login creates the user, sets an HttpOnly `SameSite=Lax` `jobvault.sid` cookie and stores one session; `/me` returns the user without `googleId`; repeat login creates no duplicate; invalid token and unverified email redirect to the failure URL with no session; logout deletes the stored session and clears the cookie; deleting the user invalidates the session (401).
- `src/modules/jobs/job.model.test.ts` (9): defaults, required fields, visibility enum, no status field, both indexes exist.
- `src/modules/jobs/jobs.validation.test.ts` (35): minimal and full input, defaults (PRIVATE), trimming and empty-to-null, skills limits and de-duplication, rejected URLs (`javascript:`, `ftp:`, `file:`, credentials, too long), required and over-long fields, date formats, server-controlled fields rejected (`createdBy`, `deletedAt`, ...), update rules (empty body, required fields not clearable), id and query bounds.
- `src/modules/jobs/jobs.service.test.ts` (36): create; Explore returns only PUBLIC non-deleted jobs, newest first with id tie-break, pagination without gaps or repeats, no `description` in lists, creator name/picture and `isOwner`; search (case-insensitive, each field, multi-term AND, regex characters literal, private jobs never match); My Contributions (own only, both visibilities, filter, order); get-by-id rules; update (partial, clearing, visibility change removes from Explore, 403 on public, 404 on private/deleted/missing); soft delete hides everywhere, second delete 404, non-creator 403/404 and the job stays intact.
- `src/modules/jobs/jobs.routes.test.ts` (23): every route 401 without a session; 201 create envelope; 400 with per-field details; mass-assignment rejected; malformed JSON; two real signed-in users (visibility, edit/delete ownership, making a job private); soft delete across endpoints; search and pagination over HTTP; `/mine` routed before `/:id`; malformed id 400; response never exposes `deletedAt`, creator id, email or Google id.

Also smoke-tested manually (earlier, before auth/jobs): the built server (`node dist/server.js`) with a throwaway in-memory MongoDB and dummy Google credentials: health 200, Google redirect with session cookie, `/me` 401, logout 200. The Jobs endpoints have only been exercised through the automated tests, not against Atlas or by hand.

Not covered by any automated test: real Google token exchange; production cookie behavior (`secure`, `trust proxy`); the graceful-shutdown path; `connectDatabase` against Atlas; startup failure when MongoDB is unreachable; that `Job.init()` runs at startup (`server.ts` is not imported by tests); search performance on large collections.

The unexplained "Vitest failed to find the runner / no tests" failure occurred again during the Jobs work (two bursts, then self-cleared); see `docs/KNOWN_ISSUES.md` §2.1.

## 12. What has NOT been implemented

- Bookmarks and application tracking (`Application` model).
- Extraction: `ExtractionTask`, BullMQ/Redis queue, Playwright worker, SSRF protections, Gemini integration. Jobs can only be created manually.
- Dashboard statistics.
- User profile editing (only `GET /api/auth/me` exists).
- Rate limiting, CSRF tokens (relies on `SameSite=Lax` and `POST` logout), account deletion.
- Frontend: auth UI, API client, anything under `client/` beyond the Vite scaffold.
- Deployment configuration (Docker, Vercel, backend host).
- CI, `.gitattributes`.
- API contracts for applications, extraction and dashboard: `docs/API.md` documents health, auth and jobs only.
- Duplicate-job detection (two users may publish the same `sourceUrl`), job restore/undelete, hard purge of soft-deleted jobs.

## 13. Next milestone: Bookmarks and application tracking

CLAUDE.md priority 4. Per the project workflow, **start by presenting a plan and wait for approval before writing code.** Source material: `docs/PRD.md` §3.6, `docs/DATABASE.md` §3 and §6, `docs/ARCHITECTURE.md` §3–§4.

Scope drawn from the docs (details to be designed with the user; `docs/API.md` has no applications contract yet):

- `Application` model (`userId`, `jobId`, `status`, `savedAt`, `appliedAt`, `statusUpdatedAt`, `notes`, timestamps) with a unique compound index on `(userId, jobId)`.
- Bookmarking creates an Application with status `SAVED`; users update their own status, notes and dates; they never touch another user's record.
- Reuse `requireAuth`, `AppError`, the envelope, the Jobs service visibility rules (`getJob`) and the shared test helpers (`server/src/test/auth.ts`, `server/src/test/database.ts`).
- Out of scope: extraction, dashboard, frontend.

Open design questions to settle in that plan:

- **What a user sees for a tracked job that was later made PRIVATE by its creator or soft-deleted.** The Jobs milestone deliberately leaves this open: it hides such jobs from everyone but the creator immediately. Options: drop the job details from the tracker, show a minimal "no longer available" placeholder, or keep a snapshot of title/company in the Application (which would retain data the creator withdrew).
- Whether bookmarking a job requires it to be visible to the user at that moment (the Jobs service already answers this with 404 for hidden jobs).
- Route shapes, pagination, and whether Explore items should report "already saved" for the caller.
