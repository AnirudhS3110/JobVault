# JobVault — Project Status (Handoff)

Last verified: 2026-12-15, by reading the source tree, `package.json`, the configuration files and `git log`, and by running typecheck, lint, build and the test suite, on branch `main` at HEAD `7dcbc6a docs: document applications module` (the first lines of section 2 and 13 were refreshed later the same day at HEAD `6fc1b00`, see the update below). This file and the other documents updated in the final documentation audit are uncommitted until the user asks for a commit (run `git status`).

**Update (2026-12-15, latest): the extraction milestone was committed as `a63f312 feat: implement URL extraction` and `6fc1b00 docs: document extraction` (no trailer, nothing pushed). Priority 6 stage A (the dashboard) has since been added on top of `6fc1b00` and is NOT committed; section 3.6 and the first block of section 13 describe it.** Earlier in the same day the extraction milestone had been implemented but not committed: Sections 3.5 and 13 describe it and how it was verified; the rest of this file still describes HEAD `7dcbc6a` unless it says otherwise.

Read this together with `CLAUDE.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/DECISIONS.md` and `docs/KNOWN_ISSUES.md`. `CLAUDE.md` and the four product documents remain the source of truth; this file records what is actually built and what to do next.

## 1. Project overview and milestones

JobVault is a community-powered job opportunity organizer and application tracker. Users submit job opportunities, review and publish them publicly or keep them private, explore public jobs, bookmark them and track their own applications. See `docs/PRD.md`.

Backend-first development order (from `CLAUDE.md`, "Current Development Priority"):

| # | Milestone | State | Commits |
|---|---|---|---|
| 1 | Project foundation | **Done** | `64bc4d0`, `ffafe34` |
| 2 | Google authentication | **Done in code and tests.** Real Google sign-in has never been run | `7685d6d`, `e574ca9` |
| 3 | Job management | **Done in code and tests.** Never run against Atlas or after a real sign-in | `3e9fb1b`, `b79d738` |
| 4 | Bookmarks and application tracking | **Done in code and tests.** Never run against Atlas or after a real sign-in | `9eb7bde`, `7dcbc6a` |
| 5 | Background extraction worker | **Done and committed** (section 3.5). Verified by the default suite and by opt-in integration runs against real Redis, Chromium and Gemini; never run against Atlas or a deployed host | `a63f312`, `6fc1b00` |
| 6 | Dashboard and testing | **In progress.** Stage A (dashboard, section 3.6) implemented, **uncommitted**. Stages B (coverage gaps and coverage tool), C (start-up and shutdown tests) and D (flaky-test investigation) not started; plan in `docs/DECISIONS.md` K4 | |
| 7 | Frontend implementation | Not started | |

Working rules from `CLAUDE.md`: explain a plan before significant changes, implement incrementally, wait for approval before each major feature, add tests, report verification honestly, do not modify unrelated files, use conventional commits, never claim something works unless verified.

Only `server/` has been built. `client/` is the Vite + React template (`client/src/App.tsx` is the stock counter page); see `docs/KNOWN_ISSUES.md` §4 for what its `package.json` already lists. Repository layout: `CLAUDE.md`, `docs/`, `server/`, `client/`, and a git-ignored `.claude/`.

## 2. Git status

Branch `main`. Commits, oldest first (`git log` on 2026-12-15):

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
7dcbc6a docs: document applications module
```

- `7685d6d`: the whole authentication module and its supporting changes (23 files under `server/`).
- `3e9fb1b`: the Jobs module (13 files): `server/src/modules/jobs/`, `server/src/test/auth.ts` (shared test sign-in helper), and edits to `app.ts`, `server.ts` and `auth.flow.test.ts`.
- `9eb7bde`: the Applications module (19 files): `server/src/modules/applications/` (5 source and 4 test files), the Jobs changes (`deletionReason`, `DELETE ?reason=`, the `application` summary, `resolveTrackedJobs`, the shared date schema, tests) and the integration edits to `app.ts` and `server.ts`.
- `7dcbc6a`: documentation for the Applications module, together with the documentation refresh that had been left uncommitted after `b79d738`.
- Commits from `7685d6d` onward have no `Co-Authored-By` trailer, at the user's request (`c614766`, `64bc4d0`, `ffafe34` do).
- **Nothing has been pushed.** `origin` is the user's GitHub repository (`AnirudhS3110/JobVault`), still at `d497706`; local `main` is ahead of it by 11 commits at HEAD `6fc1b00` (it was 9 at `7dcbc6a`; extraction added `a63f312` and `6fc1b00`). The assistant has never pushed; pushing is the user's decision.

**Committed on 2026-12-15 at the user's request:** `a63f312 feat: implement URL extraction` (everything in section 3.5: `server/src/modules/extraction/`, `server/src/workers/`, `docker-compose.yml`, config and test helpers, and edits to `app.ts`, `server.ts`, `jobs.service.ts`, `env.ts`, `package.json`/lock, `eslint.config.js`, `vitest.config.ts`, `.env.example`) and `6fc1b00 docs: document extraction`. Files were staged by explicit path after a scan for key-shaped strings (none; the `.env.example` key line is the placeholder; `server/.env` is git-ignored). **Uncommitted now:** priority 6 stage A: new `server/src/modules/dashboard/` (service, controller, routes and two test files), the `app.ts` mount, and the documentation updates for it. Suggested commits: `feat: implement dashboard statistics` and `docs: document dashboard`.

`server/.env` did not exist at the time of the earlier audit. The user created it later on 2026-12-15 and put the Gemini key in it. The assistant never created or edited it and never printed its contents; it only ran programs (the opt-in Gemini test, a worker smoke test and one real-page extraction) that load it. It is git-ignored together with `server/dist`, `server/node_modules` and `server/coverage` (`server/.gitignore`) and does not appear in `git status`. There is no `.gitattributes`: the working tree uses CRLF while the repository stores LF, so git prints LF→CRLF warnings on Windows; this is harmless.

The repository lives at `C:\Users\HP\OneDrive\Desktop\JobVault`, inside OneDrive's synced Desktop folder, which is relevant to the unexplained intermittent test failures in `docs/KNOWN_ISSUES.md` §2.1 (a hypothesis only, not a confirmed cause).

## 3. Completed work

### 3.1 Backend foundation (`64bc4d0`, extended by `7685d6d`)
- Express 5 + TypeScript (strict) + ESM (`"type": "module"`, `NodeNext`; relative imports end in `.js`).
- `server/src/app.ts` builds the app with `createApp()`; `server/src/server.ts` connects to MongoDB, awaits `Job.init()` and `Application.init()` (index builds), then listens, with graceful SIGINT/SIGTERM shutdown (10 s force exit).
- Environment validation with Zod (`config/env.ts`): throws an error listing invalid variables when first imported.
- Centralized error handling and 404 handler, morgan request logging, `helmet`, CORS limited to `CLIENT_URL` with credentials, 1 MB JSON body limit, `x-powered-by` disabled.
- `GET /api/health`. ESLint (type-aware `typescript-eslint`, errors on `any`, floating and misused promises, inconsistent type imports). Vitest + Supertest tests.

### 3.2 Google authentication (`7685d6d`)
Sign-in with Google OpenID Connect (`passport-openidconnect`), server-side sessions in MongoDB, `GET /api/auth/me`, `POST /api/auth/logout`. Covered by automated tests with a fake strategy standing in for Google. **The real Google round trip has never been exercised.** Flow in section 8, sessions in section 9.

### 3.3 Jobs module (`3e9fb1b`)
Manual job management in `server/src/modules/jobs/`: create, get, edit (including visibility), soft delete, Explore (PUBLIC, newest first, keyword search, page/limit pagination) and My Contributions. Visibility and ownership are enforced in the service layer; the creator always comes from the session. Reasons in `docs/DECISIONS.md` section H.

### 3.4 Applications module (`9eb7bde`)
Bookmarking and tracking in `server/src/modules/applications/`. Lifecycle and statuses in section 6; withdrawal behavior in section 7; reasons in `docs/DECISIONS.md` section I. It also changed Jobs additively: `Job.deletionReason`, `DELETE /api/jobs/:id?reason=` and an `application` summary on job objects.

### 3.5 URL extraction (priority 5; implemented 2026-12-15, **uncommitted**)

Decisions: `docs/DECISIONS.md` section J (J10 lists what building it changed). Contract: `docs/API.md` "Extraction". Flow: `POST /api/extractions` checks the URL and the restricted-site list, creates an `ExtractionTask` and queues only its id in BullMQ/Redis; a **separate worker process** claims it, checks the restricted list and `robots.txt`, opens the page in Chromium through a guarded proxy, reads schema.org JSON-LD, metadata and visible text, optionally asks Gemini to fill gaps, validates the draft with Zod and stores it on the task; the user polls, reviews and calls `POST /api/extractions/:id/confirm`, which creates the Job through the Jobs service.

What exists:
- **API** (`modules/extraction`): submit with the limits (2 unfinished, 20 per 24 h), same-URL de-duplication, expiry enforced in the application, stale-task timeout after 5 minutes, idempotent confirm (pre-claimed job id; concurrent confirms create one Job), 503 without Redis or when queueing fails. `createJob` gained an optional id (additive).
- **Safety:** URL guard (schemes, ports 80/443, credentials, private/loopback/link-local/IPv6 forms, `localhost`/`.local`/`.internal`/single-label hosts, LinkedIn and `lnkd.in` plus configured domains); guarded DNS (every address must be public; connect only to a validated address); `robots.txt` (RFC 9309 parser; 404/410 allows, everything else fails closed; HTTP and HTTPS identically); a per-task guarded proxy for Chromium; main-frame redirects followed by our own code with every hop authorized first (`docs/DECISIONS.md` J10); images, media and fonts never loaded; downloads, popups and service workers off; fixed failure messages.
- **Extraction:** JSON-LD `JobPosting` (location, employment type, salary, experience, deadline, skills), headings, `og:` and meta tags, visible text; CAPTCHA/login-wall detection; Gemini client with a configurable model chain (`GEMINI_MODEL_PRIMARY`, `GEMINI_MODEL_FALLBACK`), error handling by class, call/time bounds, grounding of every value in the page text, merge that only fills gaps and never writes the description.
- **Worker** (`src/workers/`): `extraction.worker.ts` (entry; `npm run dev:worker` / `npm run start:worker`), `extraction.runtime.ts` (BullMQ Worker: concurrency, 10 jobs/minute limiter, 2 attempts for transient faults only), `config/worker-env.ts` (needs only MongoDB and Redis URLs, never Google or session variables). ESLint forbids the worker files from importing the Jobs or Applications modules, and a test asserts that processing leaves `jobs` and `applications` empty.
- **Infrastructure:** `docker-compose.yml` (Redis 7, AOF persistence, `noeviction`, 256 MB cap, loopback port) and `vitest.integration.config.ts`.
- **Not done:** no frontend; no deployment configuration for the worker; see `docs/KNOWN_ISSUES.md` §3 "Extraction" for limits.

### 3.6 Dashboard (priority 6, stage A; implemented 2026-12-15, **uncommitted**)

`GET /api/dashboard` (session): the caller's `counts` (`saved`, `applications`, `interviews`, `jobsContributed`) and `applicationsByStatus` (all seven statuses, zero-filled). Contract: `docs/API.md` "Dashboard"; decisions: `docs/DECISIONS.md` K1-K3. Definitions chosen by the user: `saved` = status `SAVED`; `applications` = every status except `SAVED`; `interviews` = status `INTERVIEW` now (no history exists); `jobsContributed` = own non-deleted jobs of both visibilities; applications whose job is hidden or removed still count. Implementation: `modules/dashboard/dashboard.service.ts` (one `$group` aggregation on the caller's applications, with `userId` cast to an `ObjectId` by hand, and one `Job.countDocuments`, in parallel), a thin controller that takes the user from `req.user`, routes behind `requireAuth`, mounted in `app.ts`. No new collection or index. Tests: `dashboard.service.test.ts` 9 and `dashboard.routes.test.ts` 9. Two mutation checks were run (dropping the `userId` match made 4 tests fail; dropping `deletedAt: null` from the contributed count made 2 fail); the file was restored byte for byte.

## 4. Current backend directory structure

Excluding `node_modules/`, `dist/` and `coverage/`. Verified against the file system on 2026-12-15. Test counts are the number of tests in each file.

```
server/
  .env.example                 variable names with placeholder values (committed)
  .gitignore                   node_modules, dist, coverage, *.log, .env, .env.*, !.env.example
  eslint.config.js             flat config; type-aware rules on src/**/*.ts; ignores dist and coverage
  package.json / package-lock.json
  tsconfig.json                strict, NodeNext, ES2023, rootDir src, outDir dist
  tsconfig.build.json          excludes src/**/*.test.ts and src/test
  vitest.config.ts             setupFiles ./src/test/setup-env.ts, hookTimeout 120000
  src/
    app.ts                     createApp(): middleware order and route mounting
    server.ts                  entry point: connect DB, build indexes, listen, graceful shutdown
    app.test.ts                5 tests: health 200; 404 envelope; malformed JSON 400; AppError mapping; no leaked internals on 500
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
        health.routes.ts, health.controller.ts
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
      jobs/
        job.model.ts           Job schema (IJob, JOB_VISIBILITIES, JOB_DELETION_REASONS) and its two indexes
        jobs.validation.ts     Zod schemas: create, update, :id param, delete query, explore and my-jobs queries; shared nullableDateField
        jobs.service.ts        createJob, listExploreJobs, listMyJobs, getJob, updateJob, deleteJob, resolveTrackedJobs; JobView
        jobs.controller.ts     thin handlers; current user taken from req.user
        jobs.routes.ts         jobsRouter (requireAuth on the whole router)
        job.model.test.ts      10 tests
        jobs.validation.test.ts   42 tests
        jobs.service.test.ts   41 tests
        jobs.routes.test.ts    26 tests (real sessions, two users)
      applications/
        application.model.ts   Application schema (IApplication, APPLICATION_STATUSES) and its two indexes
        applications.validation.ts   Zod schemas: create, update, :id param, list query
        applications.service.ts      createApplication, listApplications, getApplication, updateApplication, deleteApplication; ApplicationView
        applications.controller.ts   thin handlers; current user taken from req.user
        applications.routes.ts       applicationsRouter (requireAuth on the whole router)
        application.model.test.ts    14 tests
        applications.validation.test.ts   48 tests
        applications.service.test.ts      37 tests
        applications.routes.test.ts       21 tests (real sessions, two users)
    test/
      auth.ts                  fake Google strategy (registerFakeGoogleStrategy) + loginAgent(app, claims): a supertest agent with a real session
      setup-env.ts             sets non-secret test env values before app code loads
      database.ts              startTestDatabase / stopTestDatabase / clearTestDatabase (in-memory MongoDB)
    types/
      express.d.ts             augments Express.User with PublicUser
    utils/
      app-error.ts             AppError(statusCode, code, message, details?)
```

Added by the extraction milestone (committed in `a63f312`, not shown in the tree above): `modules/extraction/` (model, validation, messages, service, controller, routes, queue producer, processor, extractors, Gemini client/transport/config, URL guard, IP classifier, guarded DNS/HTTP/proxy, robots parser/service, page fetcher, Redis connection helper, and a test file for each), `workers/` (entry, runtime, end-to-end integration test), `config/worker-env.ts`, `config/env-fields.ts`, `utils/redact.ts`, `test/fixture-server.ts`, `test/service-available.ts`, plus `docker-compose.yml` at the repository root. Added by priority 6 stage A (uncommitted): `modules/dashboard/` (`dashboard.service.ts`, `dashboard.controller.ts`, `dashboard.routes.ts`, `dashboard.service.test.ts`, `dashboard.routes.test.ts`). Empty placeholder folders are deliberately not created. There is no repository layer: the Jobs and Applications services query their models directly (`docs/DECISIONS.md` H9).

## 5. Implemented API endpoints

Full contracts (bodies, queries, errors) are in `docs/API.md`. All JSON responses use the envelope: success `{ "success": true, "data": ... }`, error `{ "success": false, "error": { "code", "message", "details?" } }`.

| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/api/health` | public | 200 `{ status: "ok", uptime, timestamp }`. Does not check the database |
| GET | `/api/auth/google` | public | 302 to Google (`response_type=code`, `scope=openid profile email`, `state`, `nonce`). Must be a full browser navigation |
| GET | `/api/auth/google/callback` | public | Success: creates or finds the user, starts a session, 302 to `CLIENT_URL`. Any failure (denied, bad state, invalid token, unverified email, email conflict): 302 to `CLIENT_URL/login?error=auth_failed`. Not JSON |
| GET | `/api/auth/me` | session | 200 `{ user }`; 401 without a valid session |
| POST | `/api/auth/logout` | public, idempotent | Destroys the stored session, clears the cookie, 200 `{ loggedOut: true }` |
| POST | `/api/jobs` | session | Create a job owned by the caller; `visibility` defaults to `PRIVATE`. 201 `{ job }` |
| GET | `/api/jobs` | session | Explore: PUBLIC, non-deleted, newest first. Query `q`, `page`, `limit`. Items omit `description` |
| GET | `/api/jobs/mine` | session | The caller's non-deleted jobs, both visibilities. Query `q`, `visibility`, `page`, `limit` |
| GET | `/api/jobs/:id` | session | Full job. 404 if missing, deleted, or private to someone else |
| PATCH | `/api/jobs/:id` | creator | Partial update, may change visibility. 403 for a non-creator on a PUBLIC job, 404 on a hidden one |
| DELETE | `/api/jobs/:id` | creator | Soft delete. Optional `?reason=FAKE_OR_MISLEADING\|REMOVED_BY_CREATOR` (default `REMOVED_BY_CREATOR`). 200 `{ deleted: true }` |
| POST | `/api/applications` | session | Bookmark `{ jobId }`: status `SAVED`. 201 on create, 200 with the existing record if already tracked. 404 if the job is missing, deleted or private to someone else |
| GET | `/api/applications` | session | The caller's tracker. Query `status`, `page`, `limit` (default 50, max 100); most recent status change first |
| GET | `/api/applications/:id` | owner | Own record with the full job when available. Someone else's or missing: 404 |
| PATCH | `/api/applications/:id` | owner | Any of `status`, `notes`, `appliedAt` |
| DELETE | `/api/applications/:id` | owner | Hard delete, any status. 200 `{ deleted: true }` |
| POST | `/api/extractions` | session | Body `{ url }`. 202 new task; 200 existing unfinished task for the same URL; 400 `VALIDATION_ERROR`/`URL_NOT_ALLOWED`; 422 `SITE_RESTRICTED` (LinkedIn etc., no task created); 429 `EXTRACTION_LIMIT_REACHED`; 503 `EXTRACTION_UNAVAILABLE` |
| GET | `/api/extractions/:id` | owner | The task (status, stage, draft, error). 404 if missing, expired or not yours |
| GET | `/api/dashboard` | session | `{ counts: { saved, applications, interviews, jobsContributed }, applicationsByStatus }` derived from the caller's own records; hidden or removed tracked jobs still count |
| POST | `/api/extractions/:id/confirm` | owner | Reviewed fields with `title`, `company`, `visibility` required, no `sourceUrl`. 201 creates the Job; 200 repeat; 409 `EXTRACTION_NOT_COMPLETED` / `EXTRACTION_ALREADY_CONFIRMED` |

Job objects carry `createdBy: { name, profilePicture }`, `isOwner` and `application: { id, status } | null` (the caller's own record); never `deletedAt`, `deletionReason`, the creator's id, email or Google id. Application objects never contain the user id.

Any other route returns 404 `NOT_FOUND`. Malformed JSON returns 400 `INVALID_JSON`; oversized body 413 `PAYLOAD_TOO_LARGE`; Zod errors 400 `VALIDATION_ERROR` with per-field `details`; unexpected errors 500 `INTERNAL_SERVER_ERROR` with a generic message (no stack or internals).

Public user object (`PublicUser`, `auth.service.ts`): `id`, `email`, `name`, `profilePicture` (string or null), `createdAt`. The Google account id is never returned.

## 6. Application lifecycle and supported statuses

An Application is one user's tracking record for one shared Job. The shared Job never holds a status.

**Statuses** (`APPLICATION_STATUSES` in `application.model.ts`): `SAVED`, `APPLIED`, `ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`.

**Lifecycle**
1. **Bookmark:** `POST /api/applications { jobId }`. The job must be visible to the caller under the Jobs rules (PUBLIC, or their own, even PRIVATE; never deleted), checked with `getJob`; otherwise 404. One atomic upsert creates the record with status `SAVED`, `savedAt` = `statusUpdatedAt` = now, `appliedAt` and `notes` null: 201. Saving again changes nothing and returns the existing record: 200. Eight simultaneous saves create one record (tested).
2. **Update:** `PATCH /api/applications/:id` with at least one of:
   - `status`: any status may change to any other (Kanban drag). `statusUpdatedAt` is set to now only when the value really changes. The first change to `APPLIED` while `appliedAt` is null and none is sent also sets `appliedAt` to now.
   - `appliedAt`: `YYYY-MM-DD` or ISO datetime with offset; `null` clears it; an explicit value always wins. Future dates are accepted.
   - `notes`: trimmed, at most 5000 characters, `""`/`null` clears it.
   `userId`, `jobId`, `savedAt`, `statusUpdatedAt`, ids and timestamps cannot be sent (400). Updates are allowed whatever the job's availability.
3. **Read:** `GET /api/applications` (own tracker, optional `status`, paginated) and `GET /api/applications/:id`. Each record includes `availability` and `job` (section 7).
4. **Remove:** `DELETE /api/applications/:id` hard-deletes the caller's own record at any status. It never touches the Job or other users' records and does not restore access to a PRIVATE job.

**Ownership:** every query filters on the session user; another user's record is 404, never 403. Request bodies never carry `userId`. Several users can track the same job independently (the unique `(userId, jobId)` index allows one record per pair).

## 7. Job visibility and withdrawal behavior

**Visibility** (unchanged by the Applications milestone): `PUBLIC` jobs are visible to every signed-in user; `PRIVATE` jobs only to their creator; soft-deleted jobs to nobody, including the creator. A job the caller may not see is 404, never 403; 403 appears only on `PATCH`/`DELETE` of a PUBLIC job the caller did not create. Holding an Application **never** makes a job visible.

**What a creator can do to withdraw a job, and what trackers then see** (`GET /api/applications` and `/:id`):

| Creator action | Effect on the Job | Tracker's application | `availability` | `job` |
|---|---|---|---|---|
| Nothing; job is PUBLIC (or the viewer is the creator) | n/a | kept | `{ state: AVAILABLE, reason: null }` | the job object |
| `PATCH { visibility: "PRIVATE" }` ("posted by mistake" / no longer public) | leaves Explore at once; only the creator can read it | kept, with status, notes and dates | `{ state: HIDDEN_BY_POSTER, reason: null }` | `null` |
| `DELETE /api/jobs/:id?reason=FAKE_OR_MISLEADING` | soft-deleted; `deletionReason` stored | kept | `{ state: REMOVED, reason: FAKE_OR_MISLEADING }` | `null` |
| `DELETE /api/jobs/:id` (no reason) | soft-deleted; `deletionReason = REMOVED_BY_CREATOR` | kept | `{ state: REMOVED, reason: REMOVED_BY_CREATOR }` | `null` |
| `PATCH { visibility: "PUBLIC" }` after hiding | back in Explore | kept | `AVAILABLE` again | the job object |

- No job content, not even the title, is returned for `HIDDEN_BY_POSTER` or `REMOVED`. A removed job never comes back (there is no restore). A new user cannot bookmark a hidden or removed job (404).
- The creator's own application for their own job stays `AVAILABLE` when they make it PRIVATE (the creator can always see it).
- The tracker keeps full control of their record in every state: they can still change its status and notes and delete it.
- `deletionReason` is the creator's own statement; V1 has no moderation. A snapshot of title and company was declined, so a hidden or removed card is recognisable only from the user's notes (`docs/KNOWN_ISSUES.md` §3).
- The alternative of letting existing trackers keep reading a PRIVATE job was considered and rejected (`docs/DECISIONS.md` I1).

## 8. Authentication flow

1. The frontend navigates the browser to `GET /api/auth/google`. `passport-openidconnect` stores `state` and a `nonce` in the session and redirects to Google.
2. Google redirects to `GOOGLE_CALLBACK_URL` (`/api/auth/google/callback`) with a code. The strategy checks `state`, exchanges the code for tokens at Google's token endpoint and validates the ID token's issuer, audience, expiry and nonce.
3. The verify callback has 5 arguments, so the userinfo endpoint is **not** called; it receives the ID token. `authenticateGoogleUser()` (`auth.passport.ts`) decodes the payload, validates it with Zod (`sub`, `email`, `email_verified`, optional `name`, `picture`) and calls `findOrCreateGoogleUser()`.
4. `findOrCreateGoogleUser()` (`auth.service.ts`) rejects `email_verified: false` (403 `EMAIL_NOT_VERIFIED`), looks the user up by `googleId`, otherwise creates it. A duplicate-key race re-reads by `googleId`; a duplicate email under a different `googleId` yields 409 `EMAIL_ALREADY_REGISTERED`.
5. The callback controller uses a custom `passport.authenticate` callback. On error or no user it logs a warning (message only) and redirects to `CLIENT_URL/login?error=auth_failed`. On success it calls `req.logIn(user)` (Passport 0.7 regenerates the session id) and redirects to `CLIENT_URL`.
6. On later requests `passport.session()` reads the user id from the session and `deserializeUser` loads the user from MongoDB on every request that carries a session. A missing user or malformed id makes the session unauthenticated.
7. Logout: `req.logout()`, then `req.session.destroy()`, then `res.clearCookie` with the same options used to set it.

Display name fallback: if Google supplies no `name`, the part of the email before `@` is used. Name, email and picture are **not** refreshed on later logins. Unverified: everything involving real Google (`docs/KNOWN_ISSUES.md` §1.1).

## 9. Session management

Implemented in `server/src/config/session.ts`:

- `express-session` with a `connect-mongo` store built on the existing Mongoose connection's driver client (`mongoose.connection.getClient()`), so `createApp()` needs an established connection. connect-mongo manages the `sessions` collection; there is no Mongoose model.
- Cookie `jobvault.sid`; `httpOnly: true`; `sameSite: 'lax'`; `secure: true` only when `NODE_ENV=production`; `maxAge` and store `ttl` 7 days; `resave: false`, `saveUninitialized: false`; signed with `SESSION_SECRET`.
- `trust proxy` is `1` in production only (`app.ts`).
- The session stores only the user id (`serializeUser`).
- Middleware order in `createApp()`: helmet, CORS, request logger, `express.json`, session, passport initialize, passport session, routes (`/api/health`, `/api/auth`, `/api/jobs`, `/api/applications`), 404 handler, error handler.

## 10. Database models and relationships

Four Mongoose models plus the connect-mongo `sessions` collection. The schemas, defaults and indexes are listed in `docs/DATABASE.md` §8 and were checked against the model files.

| Model (collection) | File | Indexes |
|---|---|---|
| User (`users`) | `modules/auth/user.model.ts` | unique `googleId`; unique `email` |
| Job (`jobs`) | `modules/jobs/job.model.ts` | `{ visibility, deletedAt, createdAt: -1, _id: -1 }` (Explore); `{ createdBy, deletedAt, createdAt: -1, _id: -1 }` (My Contributions) |
| Application (`applications`) | `modules/applications/application.model.ts` | **unique** `{ userId, jobId }`; `{ userId, statusUpdatedAt: -1, _id: -1 }` (tracker list) |
| ExtractionTask (`extractiontasks`) | `modules/extraction/extraction.model.ts` | TTL on `expiresAt` (cleanup only; the application enforces expiry); `{ userId, createdAt: -1 }` |

Relationships (references only, no cascades): `Job.createdBy` -> `User`; `Application.userId` -> `User`; `Application.jobId` -> `Job`. A Job is never given a status. `Job.deletionReason` is the only field added to the documented design for Jobs; the second Application index is the only addition for Applications. The Job and Application indexes are built by `Job.init()` and `Application.init()` before the server listens (`server.ts`; no test starts `server.ts`). **Not implemented:** `ExtractionTask` (`docs/DATABASE.md` §4). There is no text index; Explore search is a case-insensitive substring match (`docs/DECISIONS.md` H3).

## 11. Dependencies currently installed (`server/package.json`, verified)

Runtime:

| Package | Purpose |
|---|---|
| `express` ^5.3.0 | HTTP framework |
| `mongoose` ^9.13.5 | MongoDB ODM and connection |
| `zod` ^4.6.7 | Env and external-input validation |
| `dotenv` ^18.0.10 | Loads `server/.env` |
| `cors` ^2.8.6 | CORS limited to `CLIENT_URL`, credentials on |
| `helmet` ^9.0.0 | Security headers |
| `morgan` ^1.12.1 | HTTP request logging |
| `passport` ^0.7.0 | Authentication framework |
| `passport-openidconnect` ^0.1.2 | Google OpenID Connect strategy |
| `express-session` ^1.19.0 | Server-side sessions |
| `connect-mongo` ^6.0.0 | MongoDB session store |
| `bullmq` ^6.7.14, `ioredis` ^6.2.0 | Queue between the API and the worker (BullMQ needs `ioredis` installed and an already built client under ESM) |
| `playwright` ^1.66 | Chromium for the worker (browser binary stored in the user profile via `npx playwright install chromium`) |
| `cheerio` ^1.2.0 | HTML parsing for the extractors |
| `@google/genai` ^3.9.0 | Gemini client, used only by the worker |

Dev: `typescript` ~6.0.3, `tsx` ^4.23.16, `vitest` ^5.1.2, `supertest` ^7.3.2, `mongodb-memory-server` ^12.0.0, `eslint` ^10.17.0, `@eslint/js`, `typescript-eslint` ^8.76.0, `globals`, and `@types/*` for node, express, cors, morgan, passport, passport-openidconnect, express-session and supertest.

Environment: Windows 11, Node v26.15.0, npm 11.21.3.

Dev additions: `selfsigned` (throw-away TLS certificates for tests). Deliberately **not** installed: any global rate limiter.

Scripts (`server/package.json`): `dev` (`tsx watch src/server.ts`), `build` (`tsc -p tsconfig.build.json`), `start` (`node dist/server.js`), `typecheck` (`tsc --noEmit`), `lint` (`eslint .`), `test` (`vitest run`; excludes `*.integration.test.ts`), `test:integration` (opt-in; real Redis, Chromium and Gemini), `dev:worker` (`tsx watch src/workers/extraction.worker.ts`), `start:worker` (`node dist/workers/extraction.worker.js`).

## 12. Environment variables required

Validated in `server/src/config/env.ts`. Names and defaults only; never commit real values. Copy `server/.env.example` to `server/.env` (the user does this; it does not exist yet).

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development`, `production` or `test` |
| `PORT` | no | `5000` | 1-65535 |
| `CLIENT_URL` | no | `http://localhost:5173` | CORS origin and post-login redirect base; a URL with no trailing slash |
| `MONGODB_URI` | **yes** | none | Atlas connection string; also hosts sessions |
| `SESSION_SECRET` | **yes** | none | at least 32 characters |
| `GOOGLE_CLIENT_ID` | **yes** | none | Google OAuth web client |
| `GOOGLE_CLIENT_SECRET` | **yes** | none | |
| `GOOGLE_CALLBACK_URL` | no | `http://localhost:5000/api/auth/google/callback` | must exactly match an authorized redirect URI in Google Cloud |

Added by the extraction milestone (all in `server/.env.example` with placeholders; the API reads the first four, the worker reads its own set in `config/worker-env.ts`):

| Variable | Read by | Required | Default / notes |
|---|---|---|---|
| `REDIS_URL` | API (optional), worker (**required**) | worker: yes | `redis://localhost:6379` for Docker Redis. Without it the API runs and extraction answers 503 |
| `EXTRACTION_BLOCKED_DOMAINS` | API, worker | no | extra restricted domains; cannot shorten the built-in list |
| `EXTRACTION_MAX_ACTIVE_PER_USER` | API | no | 2 (1-10) |
| `EXTRACTION_MAX_TASKS_PER_USER_PER_DAY` | API | no | 20 (1-200) |
| `GEMINI_API_KEY` | worker | no | a secret; only in `server/.env`. Empty disables AI; the placeholder is a startup error |
| `GEMINI_MODEL_PRIMARY` | worker | if a key is set | model id, no default in code |
| `GEMINI_MODEL_FALLBACK` | worker | no | model id |
| `EXTRACTION_CONCURRENCY` | worker | no | 2 (1-4) |
| `EXTRACTION_NAV_TIMEOUT_MS` / `EXTRACTION_TASK_TIMEOUT_MS` | worker | no | 20000 / 60000 |

Tests set non-secret placeholder values themselves in `server/src/test/setup-env.ts`.

## 13. Test coverage and latest verification

### Latest verification: priority 6 stage A (dashboard), 2026-12-15 (uncommitted work on top of HEAD `6fc1b00`)

Run from `server/`:

| Command | Result |
|---|---|
| Start of session, before any change: `npm run typecheck`, `npm run lint`, `npm test` | exit 0 each; **32 files, 840 tests passed** (6.0 s) |
| After stage A: `npm run typecheck`, `npm run lint`, `npm run build` | all exit 0 |
| After stage A: `npm test`, three consecutive runs | run 1 **exit 1**: 34 files, **858 tests passed**, but `Errors  2 errors` (failure mode C, two `MongoClientClosedError` attributed to `src/app.test.ts`; logged in `docs/KNOWN_ISSUES.md` §2.1); runs 2 and 3 exit 0, 34 files, 858 tests. No code changed in response |
| `npm run test:integration` | **Not run in this stage.** Stage A touches neither Redis, Chromium nor Gemini; the opt-in suites have not been re-run since the extraction milestone. They will be run once at the end of the milestone |

The 18 new tests are the dashboard service (9) and route (9) tests. Nothing was run against Atlas, real Google sign-in or a real worker.

### Earlier verification: extraction milestone, 2026-12-15 (then uncommitted on top of HEAD `7dcbc6a`; since committed as `a63f312` and `6fc1b00`)

Run from `server/`:

| Command | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run build` | all exit 0 |
| `npm test` (three consecutive full runs after the last code change) | exit 0 each time: **32 files, 840 tests passed** |
| `npm run test:integration` | **Not all green.** One run earlier in the session passed entirely (4 files, 20 tests, 4 skipped placeholders). The last two runs, after the final edits, gave **19 passed, 1 failed, 4 skipped**: the Gemini connectivity test for the primary model (`gemini-3.8-flash`) failed with a 20 s timeout (and with `503 UNAVAILABLE` / "high demand" in the very first runs), while the fallback model passed every time. That failure comes from the model service, not from our code, but it is a real, repeatable-in-bursts result. All other suites passed in the last run: the producer against real Redis (Docker, Redis 7.4), Playwright against a local fixture server (13 tests), and the whole pipeline end to end (3 tests). The "skipped" ones are placeholders that only run when a service is missing |

Other checks that were actually run: worker entry smoke test (starts, connects to MongoDB and Redis, logs "Gemini: enabled (primary, fallback), key present" and never the key); one real public job page through the real worker components (robots check, Chromium, Gemini primary model): the task completed with a draft that had location, salary, duration, a skills list and a description, with `usedAi: true`; mutation checks (removing the per-hop authorization made 4 integration tests fail; earlier, in steps 2-3, removing the all-addresses check, the redirect re-validation, fail-closed robots handling and the `lnkd.in` entry each made tests fail). The Gemini primary model has been unreliable on and off (503, timeouts); the fallback has not. The processor and the model chain are built for exactly that, and one real-page run with the primary model worked.

One integration run failed in the Redis producer suite ("job is locked by another worker"): a worker process that I had started for a smoke test on the real queue was still alive and took a test job, and its lock stayed behind after it died. The leftover test jobs (the only jobs that had ever been in the dev queue) were removed with BullMQ's `obliterate` and the suite then passed. Lesson recorded: stop any worker you start; on Windows, killing the `npx` shell does not stop the Node process under it.

Intermittent Vitest "failed to find the runner" (failure mode A) recurred many times on **newly created test files** during this milestone; each was logged in `docs/KNOWN_ISSUES.md` §2.1. It never affected the three full runs above.

Tests by file in the default suite (840): `app` 5; `config/env` 13, `config/worker-env` 10; `utils/redact` 3; auth 6+5+10; jobs 10+42+41+26; applications 14+48+37+21; extraction: `extraction.model` 34, `extraction.validation` 11, `extraction.routes` 57, `extraction.processor` 41, `extraction.queue` 1, `redis-connection` 7, `extractors` 22, `gemini.client` 32, `gemini.config` 5, `gemini.transport` 6, `ip-address` 80, `url-guard` 112, `guarded-dns` 20, `guarded-http` 25, `guarded-proxy` 17, `robots.parser` 27, `robots.service` 52.

**Not verified:** see `docs/KNOWN_ISSUES.md` §3 "Extraction" (HTTPS through the proxy beyond one real page, graceful shutdown on Windows, Linux/Docker hosting of the worker, load, Atlas, real Google sign-in followed by extraction).

### Earlier verification: final documentation audit, 2026-12-15, HEAD `7dcbc6a`

Run from `server/` with `dist` removed before the build and before the tests; no application source was modified during the audit:

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm run build` | exit 0 |
| `npm test`, run 1 | exit 0: 12 files, **265 tests passed**, 3.9 s |
| `npm test`, run 2 (5 s later) | **exit 1**: 12 files, 265 tests passed, but `Errors  2 errors`: two unhandled `MongoClientClosedError: Operation interrupted because client was closed`, both attributed to `src/app.test.ts` (new "failure mode C", `docs/KNOWN_ISSUES.md` §2.1) |
| `npm test`, run 3 | exit 0: 12 files, 265 tests passed, 3.5 s |

So the suite is **not reliably green on this machine**, and a passing summary can still exit 1. Three unexplained intermittent failure modes are documented, with a reproduction log, in `docs/KNOWN_ISSUES.md` §2.1: A (Vitest "failed to find the runner"), B (in-memory MongoDB did not start within 10 s) and C (above). None has been traced to application code and none has a verified fix. Do not treat a single red run as proof of a code defect, or a green run as proof they are fixed.

**Tests by file (265 total):** `app.test.ts` 5; auth: `auth.service.test.ts` 10, `auth.routes.test.ts` 5, `auth.flow.test.ts` 6; jobs: `job.model.test.ts` 10, `jobs.validation.test.ts` 42, `jobs.service.test.ts` 41, `jobs.routes.test.ts` 26; applications: `application.model.test.ts` 14, `applications.validation.test.ts` 48, `applications.service.test.ts` 37, `applications.routes.test.ts` 21. They use Vitest, Supertest and a real in-memory MongoDB (`mongodb-memory-server`); route tests use real sessions through a fake Google strategy.

What they cover:
- **App:** health 200; 404 envelope; malformed JSON 400; `AppError` mapping; no internals leaked on 500.
- **Auth:** user created on first login, no duplicates on re-login or concurrent first logins; unverified email rejected; null picture and name fallback; email reuse by another Google account rejected (409); `googleId` never returned; claim parsing; redirect to Google has the right client id, redirect URI, scope, state and nonce; denied access and a forged `state` redirect to the failure URL; `/me` 401 without a session; the fake-strategy flow (HttpOnly `SameSite=Lax` `jobvault.sid` cookie, one stored session, logout deletes it, deleting the user invalidates the session).
- **Jobs:** model defaults, required fields, visibility enum, no status field, both indexes, `deletionReason` default and enum; every field rule in validation; Explore returns only PUBLIC non-deleted jobs with stable pagination and search (case-insensitive, per field, multi-term AND, regex characters literal); My Contributions; get, update and soft-delete rules (403 vs 404); the delete reason (default, explicit, invalid, first reason kept); responses never expose `deletedAt`, the creator's id, email or Google id.
- **Applications:** model defaults, status enum, required fields, the unique index rejecting a duplicate and the list index; validation of every field and rejection of server-controlled fields; bookmarking (201 then 200, 8 concurrent saves create one record, own PRIVATE job allowed, someone else's PRIVATE / deleted / unknown job 404); two users tracking one job independently with no status ever stored on the job; list scoping, `status` filter, pagination without gaps; status transitions, `statusUpdatedAt`, automatic, explicit and cleared `appliedAt`; another user's record 404 for read, update and delete with the record left unchanged; the three availability states with no job content leaking, recovery when a hidden job is made PUBLIC again, both deletion reasons and the default, a job hidden then deleted; removal does not restore access; the `application` summary on Explore and job detail; 401 on every route; the user id never in a response.
- A mutation check was run once: removing the visibility condition from `resolveTrackedJobs` made 4 tests fail; the code was restored byte for byte.

**Not covered by any automated test and never run:** real Google token exchange; MongoDB Atlas (`connectDatabase` has only met `mongodb-memory-server`); production cookie behavior (`secure`, `trust proxy`); the graceful-shutdown path; startup with MongoDB unreachable; that `Job.init()` and `Application.init()` run at startup (`server.ts` is not imported by tests); search performance on large collections; the real `server.ts` start-up end to end. The only manual smoke test was made during the authentication milestone (built server, `node dist/server.js`, throwaway in-memory MongoDB, dummy Google credentials, development mode): health 200, a Google redirect with a session cookie, `/me` 401, logout 200. It has not been repeated since the Jobs and Applications modules were added, and the foundation's earlier production-mode smoke test predates authentication.

## 14. What has NOT been implemented

- Extraction is implemented and committed (section 3.5) but not deployed; there is no hosting setup for the worker (Dockerfile, process manager), no metrics, and no admin view of the queue.
- Priority 6 stages B-D: coverage tool and the coverage gaps, start-up and shutdown tests (with a small `server.ts` refactor), and the flaky-test investigation (`docs/DECISIONS.md` K4). Dashboard statistics are implemented (section 3.6).
- Frontend: auth UI, API client, anything under `client/` beyond the Vite template.
- Application features beyond the V1 model: dates other than `appliedAt`, reminders, a history of status changes.
- User profile editing (only `GET /api/auth/me` exists); account deletion; session listing.
- Rate limiting; CSRF tokens (relies on `SameSite=Lax` and `POST` logout); notifications.
- Deployment configuration (Docker, Vercel, backend host); CI; `.gitattributes`.
- Duplicate-job detection, job restore, purge of soft-deleted jobs, moderation or reporting.
- (The API contract for the dashboard now exists: `docs/API.md` "Dashboard".)

## 15. Next steps

**Before anything new:**
1. ~~Commit the extraction work~~ done (`a63f312`, `6fc1b00`). Review and commit the dashboard (stage A) when you are happy with it (the assistant commits only when asked). Nothing has been pushed.
2. **Rotate the Gemini key.** It was pasted into the tracked `server/.env.example` and appeared in the chat on 2026-12-15. It never reached a commit and the file is back to a placeholder, but treat it as exposed. Before any commit, check the staged diff for key-shaped strings; never `git add -A` blindly.
3. Check model availability and quotas in your own Google AI Studio project. The primary model was intermittently overloaded in the first runs.
4. Running it locally: `docker compose up -d redis` (repository root), then in `server/`: `npm run dev` (API) and `npm run dev:worker` (worker). Both need `server/.env`.

**Current milestone (priority 6 in `CLAUDE.md`): dashboard and testing.** Stage A (dashboard) is implemented and awaiting review; next, with approval between stages: B (coverage gaps and `@vitest/coverage-v8`, one new dev dependency to confirm), C (start-up and shutdown tests; the `server.ts` diff is shown before it is applied), D (flaky-test investigation: baseline of 20 runs first, no code change until a result points somewhere). The dashboard-count question was answered (`docs/DECISIONS.md` K1-K2). Other open items touching it: no global rate limiting, the intermittent Vitest failures (§2.1), and hosting for the worker (needs Chromium, Redis and MongoDB access).
