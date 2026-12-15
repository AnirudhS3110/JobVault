# JobVault — Decision Log

Records decisions made so far. Each entry notes **who decided / where it is recorded** and the **reason, where one is known**. If no reason was recorded, the entry says so rather than guessing.

Source legend:

- **Docs** — stated in `CLAUDE.md` or `docs/*.md` (the agreed source of truth).
- **User** — chosen by the user in conversation.
- **Assistant (approved)** — proposed by Claude and explicitly approved by the user.
- **Assistant** — an implementation detail chosen by Claude within the approved plan; not separately reviewed.

Per `CLAUDE.md`, changing a Docs-sourced decision requires explaining why and asking first.

---

## A. Stack and architecture

### A1. TypeScript stack: Node.js, Express, MongoDB/Mongoose, React
- **Source:** Docs (`CLAUDE.md` Technology Stack).
- **Detail:** Backend: Node.js, Express, TypeScript, MongoDB Atlas, Mongoose, Zod, Passport (Google OpenID Connect), Redis + BullMQ, Playwright, Gemini (optional), Vitest + Supertest. Frontend: React, Vite, TypeScript, Tailwind, shadcn/ui, TanStack Query, React Hook Form, Zod, Axios.
- **Reason:** not recorded in the docs.
- **Status:** only the server-side parts through authentication exist.

### A2. Feature-oriented architecture with layered responsibilities
- **Source:** Docs (`CLAUDE.md`, `docs/ARCHITECTURE.md` §1, §3, §4).
- **Detail:** `server/src/modules/<feature>/` with routes → middleware → controller → service → (repository where useful) → Mongoose model; Zod validators per feature. Controllers stay thin; business logic lives in services. Repositories only where they add real value.
- **Reason (Docs):** separation of HTTP, validation, business logic and persistence; avoid unnecessary abstractions.
- **Applied so far:** `modules/health` and `modules/auth` follow it. No repository layer was needed for auth.

### A3. Separate extraction worker, communicating via BullMQ/Redis; polling in V1
- **Source:** Docs (`CLAUDE.md`, `docs/ARCHITECTURE.md` §2, §5, §8).
- **Detail:** the worker runs as its own process (entry `src/workers/extraction.worker.ts`), never inside an API request. The frontend polls extraction status; no WebSockets in V1. A Job is never auto-published when extraction finishes; the user must confirm.
- **Reason (Docs):** user verification is required before an extracted job is published; WebSockets are out of V1 scope.
- **Status:** not implemented.

### A4. Job data and application tracking kept separate
- **Source:** Docs (`CLAUDE.md`, `docs/DATABASE.md`, `docs/PRD.md`).
- **Detail:** a shared `Job` never stores an individual user's status; per-user tracking lives in `Application` with a unique `(userId, jobId)` index.
- **Status:** implemented in the Applications milestone (section I).

### A5. Visibility: PUBLIC and PRIVATE only in V1
- **Source:** Docs (`docs/PRD.md` §3.4, `docs/DATABASE.md` §6–§7).
- **Detail:** COMMUNITY visibility and Community collections are V2; do not implement in V1. Jobs use soft delete (`deletedAt`).

### A6. Backend-first, incremental delivery with approval gates
- **Source:** Docs (`CLAUDE.md` Development Workflow and Current Development Priority) and User.
- **Detail:** order is foundation → auth → jobs → bookmarks/applications → worker → dashboard/testing → frontend. For each feature: present a plan, wait for approval, implement in small steps, add tests, run checks, report honestly. The user explicitly requires approval before moving to the next major feature.

---

## B. Project setup

### B1. Backend directory is `server/` (lowercase)
- **Source:** User (asked to rename `Server/` to `server/`, consistent with docs).
- **Reason:** docs (`docs/ARCHITECTURE.md` §4) and the user's instructions say `server/`. The directory was originally created as `Server/`.
- **How:** renamed with `git mv` via a temporary name so Git recorded a rename on Windows.
- **Gotcha:** a stale Vitest cache (`server/node_modules/.vite`) still referred to the old path after the rename and made tests fail until deleted.

### B2. ESM with `NodeNext`
- **Source:** User (kept the `"type": "module"` they had set; chose ESM when asked).
- **Reason:** matches the user's existing `package.json` edit and the client, per the option presented. No further reason recorded.
- **Consequence:** relative imports end in `.js`; `tsx` runs dev, `tsc` builds to `dist/`, `node dist/server.js` runs production.

### B3. Strict TypeScript settings
- **Source:** Assistant (approved plan), following `CLAUDE.md` ("explicit types, avoid `any`").
- **Detail:** `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `forceConsistentCasingInFileNames`, `types: ["node"]`. `tsconfig.build.json` excludes tests and `src/test`.

### B4. TypeScript pinned to `~6.0.3` (not 7.x)
- **Source:** Assistant, flagged to the user.
- **Reason:** `typescript-eslint` 8.76 declares a peer range of `>=4.8.4 <6.1.0`; `npm install` refused TypeScript 7.0.2 alongside it. The client already uses `~6.0.3`.
- **Revisit when:** typescript-eslint supports TypeScript 7.

### B5. Removed out-of-scope dependencies
- **Source:** User (chose "remove out-of-scope ones").
- **Detail:** removed `playwright`, `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `@types/jsonwebtoken`. Re-add when their module needs them (Playwright with extraction; a rate limiter if/when decided). `bcryptjs` has no use because V1 has no passwords (`docs/PRD.md` §3.1).

### B6. Request logging with morgan
- **Source:** User (chose morgan over pino).
- **Reason:** simple, small, matches "basic" request logging. Format `combined` in production, `dev` otherwise, off in tests. There is no structured/JSON logging yet.

### B7. ESLint with type-aware `typescript-eslint`
- **Source:** User asked for ESLint; configuration is Assistant.
- **Detail:** `server/eslint.config.js` applies `recommendedTypeChecked` to `src/**/*.ts` and additionally errors on `no-explicit-any`, `no-floating-promises`, `no-misused-promises`, `consistent-type-imports`. Reason for the extra rules: `CLAUDE.md` says to avoid `any` and not to silently ignore errors.

### B8. Environment configuration validated with Zod
- **Source:** Assistant (approved plan); requirement from `CLAUDE.md` (secrets in env vars, provide `.env.example`).
- **Detail:** `server/src/config/env.ts` parses `process.env`, exits at import time with a readable message if invalid, and exports a frozen `env`. Secrets are required with no defaults. `MONGODB_URI` was optional in the foundation step and became required once auth needed the database.

### B9. No empty placeholder folders
- **Source:** Assistant (approved plan).
- **Reason:** avoid over-engineering (`CLAUDE.md`); folders are added with their features.

### B10. Commits
- **Source:** Docs (`CLAUDE.md` Git Standards) and User.
- **Detail:** conventional commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`), focused. Claude commits only when asked. The commit history is listed in `docs/PROJECT_STATUS.md` §2.
- **No `Co-Authored-By` trailer:** the user asked that commits not carry one. The first three commits (`c614766`, `64bc4d0`, `ffafe34`) were made before this request and do have it; `7685d6d` and later do not. Reason not recorded beyond the user's preference.
- **Split:** the user chose to keep authentication source and tests (`feat:`) separate from documentation (`docs:`), and to keep the already-committed foundation separate.

---

## C. API conventions

### C1. Response envelope
- **Source:** Assistant (approved) — proposed because `docs/API.md` was empty; the user accepted it and asked for it to be documented.
- **Detail:** success `{ "success": true, "data": ... }`; error `{ "success": false, "error": { "code", "message", "details?" } }`. Clients branch on `code`. Documented in `docs/API.md`.
- **Exception:** the Google callback returns browser redirects, not JSON.

### C2. Centralized error handling
- **Source:** Docs (`CLAUDE.md`); implementation Assistant (approved plan).
- **Detail:** `server/src/middlewares/error.middleware.ts` maps `AppError` to its status/code, `ZodError` to 400 `VALIDATION_ERROR`, bad JSON to 400 `INVALID_JSON`, oversized bodies to 413, and everything else to 500 `INTERNAL_SERVER_ERROR` with a generic message. Internal details are logged server-side and never returned. Express 5 forwards async errors, so no async wrapper exists.

### C3. REST, `/api` base path, health endpoint
- **Source:** Docs (REST communication) and User (`GET /api/health` required in the foundation step).

### C4. Security headers and CORS
- **Source:** Assistant (approved plan), from `docs/ARCHITECTURE.md` §9 ("restrict CORS to trusted origins").
- **Detail:** `helmet()`; CORS allows only `CLIENT_URL` with credentials; `x-powered-by` disabled; JSON body limit 1 MB (value chosen by the Assistant, no recorded reason beyond a conservative default).

---

## D. Authentication and sessions

### D1. Google sign-in only; no username/password
- **Source:** Docs (`docs/PRD.md` §3.1).

### D2. Passport.js with Google OpenID Connect via `passport-openidconnect`
- **Source:** Docs require Passport with Google OpenID Connect; the specific package was **User** (chose `passport-openidconnect` over `passport-google-oauth20`).
- **Reason (as presented when chosen):** real OIDC against Google's issuer, with state and nonce handled; matches the documented "OpenID Connect" wording. `passport-google-oauth20` is OAuth 2.0 and would deviate slightly from the wording.
- **Implementation choices (Assistant):**
  - Verify callback takes 5 arguments so the library skips the userinfo request and passes the ID token. The library checks issuer, audience, expiry, `state` and `nonce`; the application decodes the token payload and validates `sub`, `email`, `email_verified`, `name`, `picture` with Zod. The token's signature is not verified by the application because it is received directly from Google's token endpoint over TLS (the library documents that the signature checks are out of its scope).
  - `nonce` is enabled explicitly (it is opt-in in this library).
  - Scope `profile email`.

### D3. Server-side sessions: `express-session` + `connect-mongo`
- **Source:** User (chose it over a signed JWT cookie and over a Redis session store).
- **Reason (as presented when chosen):** server-side sessions let logout truly invalidate a session; the cookie holds only an opaque ID; fits Passport's standard session flow; no new infrastructure. A JWT cookie cannot revoke tokens before expiry without extra work. A Redis store would bring Redis in earlier than planned (`CLAUDE.md` schedules Redis with BullMQ).
- **Detail:** `server/src/config/session.ts`. Sessions live in the `sessions` collection in the same MongoDB database.

### D4. Cookie: HTTP-only, `SameSite=Lax`, `Secure` in production, 7 days
- **Source:** Docs require secure, HTTP-only cookies (`CLAUDE.md`); the specific attributes were **Assistant (approved plan)**.
- **Reason:** no reason was recorded for the specific attributes (`Lax`, 7 days); they were part of the plan the user approved. For context only (not a recorded rationale): `Lax` is the common default that still sends the cookie on top-level navigations such as the redirect back from Google, and `POST` logout (D5) relies on it for CSRF resistance.
- **Caveat:** `SameSite=Lax` may not work if the production frontend and API end up on different registrable domains; see `docs/KNOWN_ISSUES.md`.

### D5. Logout is `POST /api/auth/logout`, public and idempotent
- **Source:** Assistant (approved plan).
- **Reason:** `POST` prevents a cross-site link or image from logging a user out; idempotent so repeated or signed-out calls succeed.

### D6. Identity rules
- **Source:** Assistant (approved plan), supporting `docs/DATABASE.md` and `CLAUDE.md` security rules.
- **Detail:** users are identified by Google account ID (`sub` → `googleId`), not by email; unverified Google emails are rejected (403 `EMAIL_NOT_VERIFIED`); a different Google account with an already-registered email is rejected (409 `EMAIL_ALREADY_REGISTERED`); name, email and picture are not refreshed on later logins (kept minimal; no recorded product requirement).
- **`req.user`:** always derived from the session, never from client input (`CLAUDE.md`). Only the user ID is stored in the session; the user is reloaded from MongoDB on each request, so a deleted user's session becomes invalid.

### D7. Failed sign-in redirects instead of returning JSON
- **Source:** Assistant (approved plan).
- **Reason:** the callback is a browser navigation; the user is sent to `CLIENT_URL/login?error=auth_failed`. No `returnTo` handling: successful login always redirects to `CLIENT_URL`.

### D8. Server connects to MongoDB before listening
- **Source:** Assistant (approved plan).
- **Detail:** `server.ts` connects first and exits on failure; `createApp()` requires an established Mongoose connection because the session store uses its client. `/api/health` does not check the database.

### D9. Profile endpoint scope
- **Source:** Assistant (approved plan).
- **Detail:** only `GET /api/auth/me`; `docs/PRD.md` mentions a "basic user profile" without defining editing, so editing was deferred.

---

## E. Database

### E1. MongoDB Atlas with Mongoose
- **Source:** Docs (`CLAUDE.md`, `docs/DATABASE.md`).
- **Detail:** connection utility `server/src/config/database.ts`; connection string from `MONGODB_URI`. No Atlas cluster has been connected yet by the assistant; only the user can supply the URI.

### E2. User model
- **Source:** Docs (`docs/DATABASE.md` §1); additions Assistant.
- **Detail:** fields `googleId` (unique), `email` (unique, lowercased, trimmed), `name`, `profilePicture` (nullable), timestamps. See `docs/PROJECT_STATUS.md` §8.

### E3. Unique indexes rely on Mongoose index building
- **Source:** Assistant.
- **Detail:** unique indexes are declared in the schema. Tests call `User.init()` / `Job.init()` before relying on them; `server/src/server.ts` awaits `Job.init()` before listening (H10). `autoIndex` is left at Mongoose's default.

---

## F. Testing

### F1. Vitest + Supertest + `mongodb-memory-server`
- **Source:** Docs name Vitest and Supertest; `mongodb-memory-server` was **User** (chosen over mocking the model layer or a separate Atlas test database).
- **Reason (as presented when chosen):** tests exercise the real Mongoose schema, unique indexes and the real session store without network dependency on Atlas. Cost: a MongoDB binary (about 880 MB) is downloaded into `server/node_modules/.cache` on the first run.
- **Detail:** each test file starts its own in-memory server (`server/src/test/database.ts`); non-secret test env values are set in `server/src/test/setup-env.ts`; `hookTimeout` is 120 s for the first download.

### F2. A fake Passport strategy stands in for Google in flow tests
- **Source:** Assistant.
- **Reason:** the real Google round trip cannot be automated. The fake feeds an ID token into the real `authenticateGoogleUser()`, so claim validation, user creation, session login, `/me` and logout run for real. The real strategy is tested separately only for its outbound redirect and failure handling.

---

## G. Security rules carried forward (from `CLAUDE.md`)

Not yet exercised, but binding on upcoming work:

- Derive the authenticated user from the session; enforce ownership and visibility on every resource.
- Validate all external input with Zod.
- Validate URLs before passing them to Playwright; prevent SSRF (block localhost, private IP ranges, unsafe redirects); apply timeouts and resource limits; never bypass authentication barriers, CAPTCHAs or access restrictions.
- Never hardcode or log secrets; never expose API keys to the frontend.
- Missing or uncertain extracted information stays `null`; never invent it (`docs/PRD.md`, `docs/ARCHITECTURE.md` §6).
- Do not display fabricated percentage progress for extraction (`docs/ARCHITECTURE.md` §5).

---

## H. Jobs module

### H1. Scope: manual job management only
- **Source:** Docs (`CLAUDE.md` priority 3) and User (approved plan, 2026-12-15).
- **Detail:** create, read, edit, soft delete, Explore and My Contributions. No bookmarks/applications, extraction, dashboard or frontend. Manual entry stays available as the fallback required by `docs/PRD.md` §3.2.

### H2. Endpoints, pagination and response shape
- **Source:** Assistant (approved plan).
- **Detail:** `POST/GET /api/jobs`, `GET /api/jobs/mine`, `GET/PATCH/DELETE /api/jobs/:id` (contracts in `docs/API.md`). Lists use `page`/`limit` (default 20, max 50) and return `pagination { page, limit, total, totalPages }`; sort is `createdAt` desc then `_id` desc so pages are stable. List items omit `description`; the detail endpoint returns it.
- **Reason:** page/limit is the simplest for a V1 list UI and gives a total; the cursor alternative was not chosen. Omitting `description` keeps list payloads small (up to 20,000 characters each). The 20/50 numbers have no recorded reason beyond being conservative defaults.

### H3. Keyword search is a case-insensitive substring match, not a text index
- **Source:** User (chose it over a MongoDB `$text` index when asked).
- **Reason (as presented):** partial words ("eng" finds "Engineer") and terms like `C++` work, which suits a search box. `$text` is indexed but matches whole words only and tokenises punctuation away.
- **Cost:** no index can serve the regex, so a search scans the matching PUBLIC (or own) jobs. Acceptable for hundreds to low thousands of jobs; see `docs/KNOWN_ISSUES.md`.
- **Detail (Assistant):** the query is split on whitespace (first 5 terms); every term must match in at least one of `title`, `company`, `location`, `skills`, `description`; every term is regex-escaped, so user input is never interpreted as a pattern.

### H4. Free-form text for `employmentType`, `experience`, `salary`, `internshipDuration`
- **Source:** User (chose a free-form string over a fixed enum), consistent with `docs/DATABASE.md` §2.
- **Reason (as presented):** extracted page text is messy and values must never be invented; an enum would force mapping or dropping real values. Cost: no consistent values to filter on; advanced filtering is out of V1 scope.
- **Detail (Assistant):** trimmed, length-capped (see `docs/API.md`), empty string stored as `null`.

### H5. The creator may change `visibility` when editing
- **Source:** User.
- **Detail:** `PATCH` accepts `visibility`. Making a job PRIVATE, or deleting it, hides it from Explore and from everyone but the creator at once.
- **Resolved in the Applications milestone:** a user who already tracks that job keeps their record and sees "hidden by the poster", with no job content (I1).

### H6. Creator shown as name and picture, plus `isOwner`
- **Source:** User (chose name and picture over an `isOwner`-only response).
- **Detail:** `createdBy: { name, profilePicture }`, or `null` if the account no longer exists. Email, Google id, user id and `deletedAt` are never returned. `isOwner` lets the frontend decide whether to show Edit/Delete. Consequence: every signed-in user can see the Google display name and photo of anyone who publishes a PUBLIC job (also shown on that user's own PRIVATE jobs only to them).

### H7. Visibility and ownership rules
- **Source:** Docs (`docs/DATABASE.md` §6, `docs/PRD.md` §3.4); status codes Assistant (approved plan).
- **Detail:** enforced in `jobs.service.ts`; every query includes `deletedAt: null`. A job the caller may not see is `404`, never `403`, so private jobs do not reveal their existence. `403 FORBIDDEN` is used only on `PATCH`/`DELETE` when the job is PUBLIC (visible) but not the caller's. The write itself filters on `{ _id, createdBy, deletedAt: null }`, so a concurrent delete or ownership change cannot slip past the earlier check. Soft-deleted jobs are `404` even for their creator.
- **Authentication:** all job routes require a session (`docs/PRD.md` §3.4: PUBLIC means visible to authenticated users).

### H8. Input validation rules
- **Source:** Assistant (approved plan).
- **Detail:** request bodies are `strict` (unknown keys, including `createdBy` and `deletedAt`, are rejected: no mass assignment). `visibility` **defaults to PRIVATE** when omitted so nothing is published by accident. URLs must be `http`/`https`, at most 2048 characters, without embedded credentials; the check is syntactic only because nothing is fetched until extraction exists (SSRF protection belongs there). `closingDate` accepts `YYYY-MM-DD` or an ISO datetime and may be in the past. Skills are de-duplicated case-insensitively. A malformed `:id` is `400`. Length limits are listed in `docs/API.md`; they have no recorded reason beyond being generous defaults.

### H9. No repository layer for jobs
- **Source:** Assistant (approved plan).
- **Reason:** `docs/ARCHITECTURE.md` §3 says repositories only "where useful"; the queries are few and live next to the rules that use them, as in auth.

### H10. Indexes built at startup
- **Source:** Assistant (approved plan).
- **Detail:** `server.ts` awaits `Job.init()` after connecting and before listening, so the Explore and My Contributions indexes exist before traffic. This touches `server.ts`, which the plan called out.

### H11. Shared test sign-in helper
- **Source:** Assistant (approved plan).
- **Detail:** the fake Google strategy moved from `auth.flow.test.ts` to `server/src/test/auth.ts` (`registerFakeGoogleStrategy`, `loginAgent`) so the Jobs tests can hold real sessions for several users. Same constraint as before (`docs/KNOWN_ISSUES.md` §2.3): call it only from test files that do not exercise the real strategy.

### H12. `visibility` defaults to PRIVATE on create
- **Source:** Assistant (approved plan; part of the plan the user approved, not separately asked).
- **Reason:** `docs/PRD.md` §3.2 requires user verification before publishing, and `docs/PRD.md` §3.4 makes PRIVATE the restrictive option. If a client omits the field, the safe outcome is that nothing becomes public by accident. The field is still accepted as `PUBLIC` or `PRIVATE`.
- **Where:** `createJobSchema` in `server/src/modules/jobs/jobs.validation.ts`; tested in `jobs.validation.test.ts`, `jobs.service.test.ts` and `jobs.routes.test.ts`. `PATCH` has no default (absent means unchanged).
- **Consequence:** the future extraction-confirm step must send `visibility` explicitly if it wants a PUBLIC job.

### H13. Soft deletion via `deletedAt`
- **Source:** Docs (`docs/DATABASE.md` §2 field `deletedAt`, §6 "deleting or removing a job must not accidentally expose private data"); behavior Assistant (approved plan).
- **Detail:** `DELETE /api/jobs/:id` sets `deletedAt = now`; the document is kept. Every read and write query in `server/src/modules/jobs/jobs.service.ts` filters on `deletedAt: null`, so a deleted job is `404` for everyone, including its creator, and a second delete is also `404`. `deletedAt` is never serialized. There is no restore, purge or retention policy (`docs/KNOWN_ISSUES.md`). The filter is applied explicitly in each query rather than through Mongoose middleware, so it is visible where it matters.
- **Extended (I2):** `DELETE` now also stores a `deletionReason`.
- **Reason:** the docs specify `deletedAt` and the privacy rule above but record no further rationale. For context only (not a recorded reason): `Application` records will reference jobs by id (`docs/DATABASE.md` §3), and keeping the document avoids dangling references.

### H14. HTTP conventions for the jobs endpoints
- **Source:** Assistant (approved plan).
- **Detail:**
  - `PATCH` (partial update), not `PUT`: clients send only changed fields and an empty body is `400`.
  - `DELETE` responds `200 { data: { deleted: true } }` rather than `204`, matching the logout response and the always-JSON envelope (`docs/DECISIONS.md` C1).
  - `GET /api/jobs/mine` is a sub-path of `/api/jobs` and is registered before `/:id`; a test guards the ordering.
  - A malformed `:id` is `400 VALIDATION_ERROR`; a well-formed unknown id is `404`.
  - The caller is read from `req.user` by `currentUserId()` in `server/src/modules/jobs/jobs.controller.ts`; request bodies and URLs never carry a user id (`CLAUDE.md` security rules).
  - Controllers parse with Zod and call the service; the `ZodError` is mapped to `400` by the existing error handler. There is no separate validation middleware.

### H15. Jobs were delivered as two local commits, with no trailer
- **Source:** User.
- **Detail:** `3e9fb1b feat: implement jobs module` (code, tests, shared test helper, `app.ts`/`server.ts` integration) and `b79d738 docs: document jobs module`, following the same code/docs split as authentication (`docs/DECISIONS.md` B10). No `Co-Authored-By` trailer; nothing pushed.

---

## I. Applications module (bookmarks and tracking)

### I1. A tracked job the creator withdraws: the record stays, the job content does not
- **Source:** User (planning discussion, 2026-12-15). The user first proposed letting existing trackers keep reading a job made PRIVATE, then chose **not** to amend the documented rule, so `docs/PRD.md` §3.4 and `docs/DATABASE.md` §6 ("PRIVATE is visible only to the creator") are unchanged.
- **Detail:** an Application is never deleted or hidden because its job was made PRIVATE or soft-deleted. Its owner keeps status, notes and dates and sees `availability`: `AVAILABLE`, `HIDDEN_BY_POSTER` (job is PRIVATE and not theirs) or `REMOVED` (soft-deleted, with the stored reason). For the last two `job` is `null`: no title, company or any other content. Holding an Application grants no access to a job; `getJob`, Explore and the creator rules are untouched. A hidden job becomes `AVAILABLE` again if its creator makes it PUBLIC; a removed job never does.
- **Reason:** the user wanted trackers to learn that the posting was withdrawn without exposing a job its creator hid, and to keep their application history. A snapshot of title and company was offered and declined because it would retain text the creator withdrew and add fields to the agreed schema.
- **Cost (accepted):** a card for a hidden or removed job cannot be recognised except from the user's own notes.

### I2. The creator states why a job is deleted
- **Source:** User (chose `DELETE ?reason=`); Assistant (approved plan) for the details.
- **Detail:** `DELETE /api/jobs/:id?reason=FAKE_OR_MISLEADING|REMOVED_BY_CREATOR`; omitting `reason` stores `REMOVED_BY_CREATOR`, so existing clients are unaffected. "Posted by mistake or no longer public" is the existing `PATCH visibility: PRIVATE`. The reason is stored in the new nullable `Job.deletionReason`, set with `deletedAt` and never changed. This is the only schema addition to Job; it is the creator's own claim and there is no moderation. Alternatives not chosen: a separate `POST /withdraw` endpoint, and making `reason` mandatory (a breaking change).

### I3. `/api/applications` resource; bookmarking is `POST /api/applications { jobId }`
- **Source:** User (chose it over `PUT /api/jobs/:id/bookmark`).
- **Detail:** list, read, update and delete live under `/api/applications`, keyed by application id, in `server/src/modules/applications/` (same layout as `modules/jobs`). Contracts are in `docs/API.md`.

### I4. Job views carry the caller's own `application` summary
- **Source:** User (chose the additive field over leaving Jobs untouched).
- **Detail:** every job object from the Jobs endpoints has `application: { id, status } | null`, loaded for the viewer in one indexed query per page. The stored Job still never holds a status; `docs/API.md` was reworded accordingly. Application-embedded jobs reuse the same view with the summary already in hand (no extra query).

### I5. Un-bookmarking is a hard delete, allowed at any status
- **Source:** User (chose it over "only while SAVED").
- **Detail:** `DELETE /api/applications/:id` removes the caller's own record whatever its status. Users who want history keep it by choosing `WITHDRAWN`. It does not restore access to a PRIVATE job, and a user can clear the card of a removed job.

### I6. Ownership: an application is private to its user
- **Source:** Docs (`CLAUDE.md` security rules, `docs/PRD.md` §7); status codes Assistant (approved plan).
- **Detail:** every query filters on the session user; another user's record is `404`, never `403`. Request bodies never carry `userId`; bodies are strict, so `userId`, `jobId` (on update), `savedAt` and timestamps are rejected. Bookmarking calls `getJob` first, so it cannot reveal or probe a job the user cannot see; it also means a deleted job can never be bookmarked again. Updates stay allowed whatever the job's availability.

### I7. Status, notes and date rules
- **Source:** Assistant (approved plan; not separately reviewed beyond the plan).
- **Detail:** any status may change to any other (a Kanban drag); `statusUpdatedAt` moves only on a real change; the first move to `APPLIED` with no `appliedAt` stamps it, an explicit `appliedAt` wins and `null` clears it, moving back to `SAVED` keeps it; no future-date check. Notes: trimmed, at most 5000 characters, empty stored as `null`. `appliedAt` is the only user date because `docs/DATABASE.md` §3 defines no other; interview or offer dates would need a schema change. The tracker list is sorted `statusUpdatedAt` desc then `_id`, 50 per page by default and 100 at most (a Kanban board wants more per page than Explore). The 5000, 50 and 100 have no recorded reason beyond being generous defaults.

### I8. Bookmarking is one atomic, idempotent upsert
- **Source:** Assistant (approved plan).
- **Detail:** `updateOne` with `$setOnInsert` and the unique `(userId, jobId)` index, so double clicks and concurrent requests create one record. Timestamps are written by hand so a repeat save does not change `updatedAt`. First save `201`, repeat `200` with the existing record unchanged. A save that races a creator making the job PRIVATE just leaves a record that shows `HIDDEN_BY_POSTER`; no content leaks, so no extra locking.

### I9. One index beyond `docs/DATABASE.md`
- **Source:** Assistant (approved plan).
- **Detail:** `(userId, statusUpdatedAt desc, _id desc)` for the tracker list, in addition to the required unique `(userId, jobId)`. Both are built by `Application.init()` before the server listens (`server.ts`).

### I10. Small refactors in Jobs
- **Source:** Assistant (approved plan).
- **Detail:** `jobs.service.ts` exports `resolveTrackedJobs` (one batched read of what a viewer sees for the jobs they track; it loads content only for jobs the viewer may see and only `deletedAt` and `deletionReason` for the rest), so the Applications service never builds job views itself. `jobs.validation.ts` exports the existing date schema (renamed `nullableDateField`) so `appliedAt` and `closingDate` share one rule. `jobs.service.ts` now imports the Application model (a model-only dependency; `applications.service.ts` imports `jobs.service.ts`, so there is no cycle).
