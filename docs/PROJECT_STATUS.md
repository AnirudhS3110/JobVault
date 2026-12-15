# JobVault — Project Status (Handoff)

Last verified: 2026-12-15, against the source tree and `git log` on branch `main` (HEAD `b79d738`). The Applications milestone (section 3.4) is implemented and verified; its code is commit `9eb7bde` and its documentation is the `docs:` commit after it.

Read this together with `CLAUDE.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/DECISIONS.md` and `docs/KNOWN_ISSUES.md`. `CLAUDE.md` and the four product docs remain the source of truth; this file records what is actually built.

## 1. Project overview

JobVault is a community-powered job opportunity organizer and application tracker. Users submit job URLs (later, with automated extraction), review and publish opportunities publicly or keep them private, explore public jobs, bookmark them, and track their own applications. See `docs/PRD.md`.

Backend-first development order (from `CLAUDE.md`):

1. Project foundation — **done**
2. Google authentication — **done (real Google sign-in not yet manually verified)**
3. Job management — **done (committed in `3e9fb1b`; not exercised against Atlas or a real Google sign-in)**
4. Bookmarks and application tracking — **done, committed locally (see section 3.4); not exercised against Atlas or a real Google sign-in**
5. Background extraction worker — **next**
6. Dashboard and testing
7. Frontend implementation

Working rules from `CLAUDE.md`: explain a plan before significant changes, implement incrementally, wait for approval before each major feature, add tests, report verification honestly, do not modify unrelated files, use conventional commits.

Only the `server/` directory has been built. `client/` is the untouched Vite + React scaffold.

## 2. Git status

Branch: `main`. Everything described in this document is committed locally; the final `docs:` commit below is the one that contains this file (run `git status` to confirm the tree is clean). Commits, oldest first (verified with `git log` on 2026-12-15):

```
d497706 initial
c614766 docs: add project instructions and product, architecture and database docs
64bc4d0 chore: scaffold Express and TypeScript backend foundation
ffafe34 docs: document API response envelope and health endpoint
7685d6d feat: implement Google authentication
e574ca9 docs: document authentication implementation
3e9fb1b feat: implement jobs module
b79d738 docs: document jobs module
9eb7bde feat: implement applications module
(next)  docs: document applications module   (this documentation update; run `git log` for its hash)
```

- `7685d6d` contains the whole authentication module and its supporting changes (23 files under `server/`).
- `3e9fb1b` contains the Jobs module (13 files): everything under `server/src/modules/jobs/`, `server/src/test/auth.ts` (shared test sign-in helper), and edits to `server/src/app.ts`, `server/src/server.ts` and `server/src/modules/auth/auth.flow.test.ts`.
- `9eb7bde` contains the Applications module (19 files): everything under `server/src/modules/applications/` (5 source files and 4 test files), the Jobs changes (`deletionReason`, `DELETE ?reason=`, the `application` summary, `resolveTrackedJobs`, the shared date schema, and their tests) and the integration edits to `server/src/app.ts` and `server/src/server.ts`. The documentation (including the refresh made after `b79d738`) is in the `docs:` commit that follows it.
- Commits from `7685d6d` onward have no `Co-Authored-By` trailer, at the user's request (the earlier three, `c614766`, `64bc4d0`, `ffafe34`, do).
- Nothing has been pushed: `origin` is the user's GitHub repository (`AnirudhS3110/JobVault`) and local `main` is ahead of `origin/main` by 9 commits once both Applications commits exist (7 before them). The assistant has never pushed; pushing is the user's decision.

`server/.env` does not exist. It is git-ignored (`server/.gitignore`), as are `server/dist` and `server/node_modules`. There is no `.gitattributes`, so git prints LF→CRLF warnings on Windows; this is harmless.

The repository lives at `C:\Users\HP\OneDrive\Desktop\JobVault`, inside OneDrive's synced Desktop folder. This is relevant to the unexplained intermittent test failures in `docs/KNOWN_ISSUES.md` §2.1 (a hypothesis only, not a confirmed cause).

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

### 3.3 Jobs module (committed in `3e9fb1b`)

Manual job management in `server/src/modules/jobs/`: create, get, edit (including visibility), soft delete, Explore (PUBLIC, newest first, keyword search, page/limit pagination) and My Contributions. Visibility and ownership are enforced in the service layer; the creator always comes from the session. Design choices and their reasons are in `docs/DECISIONS.md` section H; limitations in `docs/KNOWN_ISSUES.md`. Covered by 103 automated tests when committed (119 now, after section 3.4 extended it); not exercised against Atlas or with a real Google sign-in.

### 3.4 Applications module (committed in `9eb7bde`)

Bookmarking and tracking in `server/src/modules/applications/`: `POST /api/applications` bookmarks a job (status `SAVED`), `GET /api/applications` lists the caller's tracker, `GET`/`PATCH`/`DELETE /api/applications/:id` read, update (status, notes, `appliedAt`) and remove their own record. Contracts are in `docs/API.md`; design choices and reasons in `docs/DECISIONS.md` section I. Summary of the rules:

- An Application is private to its user (another user's record is 404) and is always created through the Jobs visibility check (`getJob`), so a user can never bookmark a job they cannot see. A shared Job never holds a status.
- If the creator makes a tracked job PRIVATE, the tracker keeps the record and sees `availability.state = HIDDEN_BY_POSTER` with `job: null`. If the creator deletes it, they see `REMOVED` with `reason` `FAKE_OR_MISLEADING` or `REMOVED_BY_CREATOR`, also with `job: null`. No job content is ever returned for those two states, and holding an Application never grants access to a job. `docs/PRD.md` §3.4 and `docs/DATABASE.md` §6 are unchanged.
- Changes outside the new module: `Job.deletionReason` (new nullable field) and `DELETE /api/jobs/:id?reason=` (default `REMOVED_BY_CREATOR`); job objects from the Jobs endpoints gain `application: { id, status } | null` (the caller's own record); `jobs.service.ts` exports `resolveTrackedJobs`; `jobs.validation.ts` exports the date schema as `nullableDateField`; `app.ts` mounts the router; `server.ts` awaits `Application.init()` next to `Job.init()`.
- 120 new tests plus 16 added to the Jobs tests; a deliberate removal of the visibility check in `resolveTrackedJobs` was confirmed to fail 4 tests, then restored.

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
      applications/            (section 3.4)
        application.model.ts   Application schema (IApplication, APPLICATION_STATUSES) and its two indexes
        applications.validation.ts   Zod schemas: create, update, :id param, list query
        applications.service.ts      createApplication, listApplications, getApplication, updateApplication, deleteApplication; ApplicationView
        applications.controller.ts   thin handlers; current user taken from req.user
        applications.routes.ts       applicationsRouter (requireAuth on the whole router)
        application.model.test.ts    14 tests
        applications.validation.test.ts   48 tests
        applications.service.test.ts      37 tests
        applications.routes.test.ts       21 tests (real sessions, two users)
      jobs/
        job.model.ts           Job schema (IJob, JobDocument, JOB_VISIBILITIES) and its two indexes
        jobs.validation.ts     Zod schemas: create, update, :id param, explore and my-jobs queries
        jobs.service.ts        createJob, listExploreJobs, listMyJobs, getJob, updateJob, deleteJob, resolveTrackedJobs; JobView
        jobs.controller.ts     thin handlers; current user taken from req.user
        jobs.routes.ts         jobsRouter (requireAuth on the whole router)
        job.model.test.ts      10 tests
        jobs.validation.test.ts   42 tests
        jobs.service.test.ts   41 tests
        jobs.routes.test.ts    26 tests (real sessions, two users)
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

Not present yet (documented in `docs/ARCHITECTURE.md` as planned): `modules/extraction`, `modules/dashboard`, `workers/`. Empty placeholder folders are deliberately not created.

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
| DELETE | `/api/jobs/:id` | Creator only; soft delete (`deletedAt`). Optional `?reason=FAKE_OR_MISLEADING\|REMOVED_BY_CREATOR` (default `REMOVED_BY_CREATOR`) is stored in `deletionReason`. 200 `{ data: { deleted: true } }` |

Job responses include `createdBy: { name, profilePicture }`, `isOwner` and `application: { id, status } | null` (the caller's own record); never `deletedAt`, `deletionReason`, the creator's id, email or Google id.

Applications (all require a session; section 3.4; full contracts in `docs/API.md`):

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/applications` | Bookmark `{ jobId }`: status `SAVED`. 201 on create, 200 with the existing record if already tracked. 404 if the job is missing, deleted or PRIVATE to someone else |
| GET | `/api/applications` | The caller's tracker. Query `status`, `page`, `limit` (default 50, max 100); newest status change first |
| GET | `/api/applications/:id` | Own record with the full job when available. Someone else's or missing: 404 |
| PATCH | `/api/applications/:id` | Own record; any of `status`, `notes`, `appliedAt` |
| DELETE | `/api/applications/:id` | Own record, any status; hard delete. 200 `{ data: { deleted: true } }` |

Each application carries `availability: { state: AVAILABLE \| HIDDEN_BY_POSTER \| REMOVED, reason }` and `job` (null unless `AVAILABLE`).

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

Three Mongoose models exist: **User** (`server/src/modules/auth/user.model.ts`, collection `users`), **Job** (`server/src/modules/jobs/job.model.ts`, collection `jobs`) and **Application** (`server/src/modules/applications/application.model.ts`, collection `applications`), each described below.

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

**Job** matches `docs/DATABASE.md` §2: `title`, `company`, `sourceUrl`, `visibility` (`PUBLIC`|`PRIVATE`) and `createdBy` (ObjectId ref `User`) are required; `description`, `applicationUrl`, `location`, `employmentType`, `experience`, `salary`, `internshipDuration`, `closingDate` and `deletedAt` default to `null`; `skills` defaults to `[]`; timestamps from `timestamps: true`. It holds no application status. **Added in the Applications milestone** (not in `docs/DATABASE.md` before it, now documented there): `deletionReason` (`FAKE_OR_MISLEADING` | `REMOVED_BY_CREATOR` | `null`, default `null`), set together with `deletedAt`. Indexes (built by `Job.init()`, called in `server.ts` before listening):

- `{ visibility: 1, deletedAt: 1, createdAt: -1, _id: -1 }` for Explore.
- `{ createdBy: 1, deletedAt: 1, createdAt: -1, _id: -1 }` for My Contributions.

There is no text index: keyword search is a case-insensitive substring match (see `docs/DECISIONS.md` H3). Application-level limits (lengths, URL rules) live in Zod, not in the schema.

**Application** matches `docs/DATABASE.md` §3: `userId` (ref `User`), `jobId` (ref `Job`), `status` (`SAVED`|`APPLIED`|`ASSESSMENT`|`INTERVIEW`|`OFFER`|`REJECTED`|`WITHDRAWN`, default `SAVED`), `savedAt` and `statusUpdatedAt` (default now), `appliedAt` and `notes` (default `null`), timestamps. Indexes (built by `Application.init()`, awaited in `server.ts` before listening):

- **unique** `{ userId: 1, jobId: 1 }`: one record per user and job; also the lookup for "does this user track these jobs".
- `{ userId: 1, statusUpdatedAt: -1, _id: -1 }` for the tracker list (an addition beyond `docs/DATABASE.md`, now documented there).

Relationships: `Job.createdBy` -> `User`; `Application.userId` -> `User`; `Application.jobId` -> `Job`. **Not implemented:** `ExtractionTask` (specified in `docs/DATABASE.md` §4).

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

Environment: Windows 11, Node v26.15.0, npm 11.21.3; repository under `C:\Users\HP\OneDrive\Desktop\JobVault`.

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

### Latest run: after the Applications milestone, 2026-12-15 (results recorded before committing; re-run after committing is reported in the same session and was unchanged)

Run from `server/` with `dist` removed before the build and again before the tests:

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm run build` | exit 0 (output includes `dist/modules/applications/`) |
| `npm test` | 12 files, **265 tests passed** (129 before this milestone + 120 new Applications tests + 16 added to Jobs tests), about 3.7 s |

The intermittent failures described in `docs/KNOWN_ISSUES.md` §2.1 did **not** recur in any of the 6 full-suite runs made this session (the first, 129 tests, before any change, and 5 during or after this milestone), so no row was added to the reproduction log. That is not evidence they are fixed.

Applications tests, in addition to the counts listed in section 4: model defaults, status enum, required fields and both indexes (the unique index rejecting a second record); validation of every field and rejection of `userId`, `jobId` and other server-controlled fields; service behaviour (idempotent and 8-way concurrent bookmarking creating one record; own PRIVATE job allowed; PRIVATE-to-someone-else, deleted and unknown jobs 404; two users tracking one job independently with no status ever stored on the job; list scoping, status filter, pagination without gaps; status transitions, `statusUpdatedAt`, automatic, explicit and cleared `appliedAt`; another user's record 404 for read, update and delete with the record unchanged; the three availability states with no job content leaking, recovery when a hidden job is made PUBLIC again, both deletion reasons and the default; removing an application does not restore access); and the same flows over HTTP with two real signed-in users, including the 401 on every route.

A mutation check was run once: deleting the visibility condition from `resolveTrackedJobs` made 4 tests fail; the code was then restored byte for byte.

### Earlier run: after the Jobs commits (HEAD `b79d738`)

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm run build` | exit 0 |
| `npm test` (3 consecutive runs) | run 1: **failed**: 7 files passed, `job.model.test.ts` failed because the in-memory MongoDB did not start (`Instance failed to start within 10000ms`), 120 passed and 9 skipped, 23.8 s. Runs 2 and 3: 8 files, **129 tests passed** |

The test suite is therefore **not reliably green on this machine**. The run-1 failure is test infrastructure, not application code (the next two runs passed with no change), but its cause is unknown; see `docs/KNOWN_ISSUES.md` §2.1 (failure mode B, and mode A "Vitest failed to find the runner", which occurred in bursts earlier the same day).

The 129 passing tests are the 26 from before the Jobs milestone plus 103 new ones.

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

The intermittent Vitest failures (mode A "Vitest failed to find the runner / no tests", mode B "in-memory MongoDB did not start") are unexplained and unresolved; they are documented, with a reproduction log and proposed diagnostic steps, in `docs/KNOWN_ISSUES.md` §2.1. Do not treat a single red run as proof of a code defect, and do not treat a green run as proof they are fixed.

## 12. What has NOT been implemented

- Application tracking features beyond the V1 model: dates other than `appliedAt` (interview or offer dates), reminders, an activity history of status changes, and the Kanban UI (frontend).
- Extraction: `ExtractionTask`, BullMQ/Redis queue, Playwright worker, SSRF protections, Gemini integration. Jobs can only be created manually.
- Dashboard statistics.
- User profile editing (only `GET /api/auth/me` exists).
- Rate limiting, CSRF tokens (relies on `SameSite=Lax` and `POST` logout), account deletion.
- Frontend: auth UI, API client, anything under `client/` beyond the Vite scaffold.
- Deployment configuration (Docker, Vercel, backend host).
- CI, `.gitattributes`.
- API contracts for extraction and dashboard: `docs/API.md` documents health, auth, jobs and applications.
- Duplicate-job detection (two users may publish the same `sourceUrl`), job restore/undelete, hard purge of soft-deleted jobs.


## 13. Next steps

**Bookmarks and application tracking (CLAUDE.md priority 4) is done and committed locally** (`9eb7bde feat: implement applications module`, then `docs: document applications module`; section 3.4; design in `docs/DECISIONS.md` section I; contracts in `docs/API.md`). Before moving on:

- Nothing has been pushed; pushing is the user's decision.
- Nothing in this milestone has run against Atlas, a real Google sign-in, or the real `server.ts` start-up (`Application.init()` is awaited there but no test starts `server.ts`).

**Next milestone: priority 5, the background extraction worker** (`docs/PRD.md` §3.2, `docs/ARCHITECTURE.md` §2, §5, §6, §9). As always, present a plan and wait for approval before writing code. It needs Redis, BullMQ, Playwright and optionally Gemini, none of which are installed yet, and the SSRF protections from `CLAUDE.md`. The confirm step must send `visibility` explicitly if it wants a PUBLIC job (`docs/DECISIONS.md` H12). Dashboard counts (priority 6) will have to decide whether applications whose job is hidden or removed still count (`docs/KNOWN_ISSUES.md` section 3).
