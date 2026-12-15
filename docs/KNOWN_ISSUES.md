# JobVault — Known Issues, Unverified Behavior and Pending Setup

Last updated: 2026-12-15 (after the Applications milestone, commit `9eb7bde`). Items are grouped by how certain we are. "Verified" means observed running; "unverified" means reasoned about or not exercised.

## 1. Unverified behavior (highest priority)

### 1.1 Real Google sign-in has never been run
- Nothing has talked to Google. The automated tests replace Google's side with a fake strategy that supplies an ID token (`server/src/modules/auth/auth.flow.test.ts`), and the real strategy is only tested for its outbound redirect and its handling of denied access or a forged `state` (`auth.routes.test.ts`).
- Unconfirmed in particular: the code-for-token exchange; that Google's real ID token contains `email`, `email_verified`, `name` and `picture` in the shape `googleClaimsSchema` (`auth.validation.ts`) expects (for example, `email_verified` must be a boolean); that `nonce` round-trips; that the registered redirect URI matches `GOOGLE_CALLBACK_URL` exactly.
- **How to verify:** complete section 5, run `npm run dev` in `server/`, open `http://localhost:5000/api/auth/google` in a browser, sign in, confirm the redirect to `CLIENT_URL`, then call `GET /api/auth/me` from the same browser (the cookie is sent automatically; for example open `http://localhost:5000/api/auth/me`). Confirm a `users` document and a `sessions` document in MongoDB, then `POST /api/auth/logout` and confirm `/me` returns 401 and the session document is gone.
- If the claims check fails on a real token, the user will be redirected to `CLIENT_URL/login?error=auth_failed` and the server logs `Google sign-in failed:` with a short message. The generic message is deliberate (it avoids logging tokens), so debugging may need temporary extra logging.

### 1.1b Jobs endpoints have only been exercised by automated tests
- The Jobs model, service and route tests (all but the 35 validation tests) use a real Mongoose connection to an in-memory MongoDB; the route tests use real sessions created through a fake Google strategy. The endpoints have not been called by hand, against Atlas, or after a real Google sign-in.
- `Job.init()` is awaited in `server.ts` before listening, but no test starts `server.ts`, so that line is unverified. On Atlas, building the two indexes at startup is only a no-op once they exist.

### 1.1c Applications endpoints have only been exercised by automated tests
- Same situation as 1.1b: model, service and route tests use an in-memory MongoDB and real sessions through a fake Google strategy. The endpoints have not been called by hand, against Atlas, or after a real Google sign-in.
- `Application.init()` is awaited in `server.ts` next to `Job.init()`; no test starts `server.ts`, so that line is unverified (the tests call `Application.init()` themselves and check both indexes exist). The tracker's behavior under concurrent double-clicks was tested with 8 parallel requests on a single-node in-memory MongoDB, not on Atlas.

### 1.2 Production-mode behavior is untested
- Not exercised with auth: `NODE_ENV=production` (`secure` cookie, `trust proxy` = 1, `combined` logging). The `secure` cookie is only sent over HTTPS, so running production mode over plain `http://localhost` will appear to lose the session.
- The foundation was smoke-tested with `node dist/server.js` in production mode before auth existed; the auth-era smoke test used the default (development) mode.

### 1.3 Atlas connection never exercised
- `connectDatabase` (`server/src/config/database.ts`, 10 s server-selection timeout) has only run against `mongodb-memory-server`. Atlas network access (IP allowlist), user credentials and TLS behavior are unverified.

### 1.4 Graceful shutdown
- The SIGINT/SIGTERM path in `server/src/server.ts` (close HTTP server, disconnect MongoDB, 10 s force exit) has not been exercised, because test servers were stopped by killing the process. Behavior on Windows signal handling is untested.

### 1.5 Startup failure paths
- Behavior when `MONGODB_URI` is set but unreachable (process should log `Failed to start server:` and exit 1) is reasoned from the code, not run.

## 2. Test-suite issues

### 2.1 Intermittent Vitest failures (cause unknown; under investigation)

**Status: unresolved. The root cause has not been found, and no fix has been verified.** Two distinct failure modes have been seen. They may or may not share a cause. None of them was ever traced to application code: every failing run was followed by passing runs with no source change.

#### Failure mode A: "Vitest failed to find the runner" / "no tests"

- **Exact symptom.** The run exits 1. Every test file listed is `(0 test)`, the summary reads `Test Files  N failed (N)` and `Tests  no tests`, and each file reports:
  ```
  Error: Vitest failed to find the runner. One of the following is possible:
  - "vitest" is imported directly without running "vitest" command
  - "vitest" is imported inside "globalSetup" ...
  - "vitest" is imported inside Vite / Vitest config file
  - Otherwise, it might be a Vitest bug. ...
  ```
  with a code frame on the file's first `beforeAll(...)`/`describe(...)` call (for example `src/app.test.ts:9:1`, `src/modules/jobs/jobs.routes.test.ts:58:1`). No application error, stack trace or MongoDB message accompanies it. Runs fail in about one second.
- **Occurs in bursts of 3-4 consecutive runs.** Seen on 2026-12-15 during the Jobs milestone (details in the log below):
  1. After writing `server/src/modules/jobs/jobs.routes.test.ts`: 4 consecutive runs of `npx vitest run src/modules/jobs/jobs.routes.test.ts` failed (1 file, `no tests`).
  2. After running `npm run typecheck`, `npm run lint` and a clean build (`rm -rf dist && npm run build`): 3 consecutive `npm test` runs and 1 `npx vitest run` failed (all 8 files, `no tests`).
- **It cleared without any source-code change.** In both bursts the next runs passed with no edit to any file in between (the full suite passed with 8 files and 129 tests, and the single file then passed with 23 tests).
- **It is not caused by `dist/`.** After burst 2 the suite passed with `server/dist` present and again with it removed.
- **Earlier occurrence (authentication milestone, exact date not recorded).** All 4 test files failed within about one second with no output detail, immediately after stopping a smoke-test server and its `mongod`. 7 later runs passed.
- **Environment when it occurred.** Windows 11 Home, Node v26.15.0, npm 11.21.3, Vitest 5.1.2, `mongodb-memory-server` 12.0.0. The repository is located at `C:\Users\HP\OneDrive\Desktop\JobVault`, that is, **under the OneDrive-synced Desktop folder**. Whether OneDrive sync or an antivirus scan was actually running on that folder at the time has **not** been checked.

#### Failure mode B: in-memory MongoDB did not start (first seen 2026-12-15)

- **Exact symptom.** One test file fails and its tests are skipped; the other files pass. Output (from the first `npm test` after the Jobs commits):
  ```
  stderr | src/modules/jobs/job.model.test.ts
  Starting the MongoMemoryServer Instance failed, enable debug log for more information. Error:
   GenericMMSError: Instance failed to start within 10000ms
  ...
  FAIL  src/modules/jobs/job.model.test.ts
  Error: Instance failed to start within 10000ms
   Test Files  1 failed | 7 passed (8)
        Tests  120 passed | 9 skipped (129)
     Duration  23.78s
  ```
  A normal full run takes about 1.5-3 seconds.
- **Context.** It happened on the first `npm test` after `rm -rf dist; npm run build` (preceded by typecheck and lint in the same shell command). The next two runs passed (8 files, 129 tests).
- **Relationship to mode A is unknown.** It is a different error, but it shares the pattern: it followed heavy file or CPU activity and cleared by itself.

#### Hypotheses (NONE confirmed)

1. **OneDrive sync or antivirus file locking.** The repository is under `OneDrive\Desktop`; freshly written files (new tests, `dist/`) might be briefly locked or re-stamped while Vitest loads them or `mongod` starts. **This is only a hypothesis, not a confirmed cause.** Not tested.
2. **Parallel `mongod` start-up contention.** Each test file starts its own in-memory MongoDB (`server/src/test/database.ts`), so a full run launches 8 `mongod` processes at once. This could explain mode B; it does not obviously explain mode A, which also failed with a single test file (one `mongod`) and before any database was reached.
3. **A stale or half-written Vitest/Vite cache** under `server/node_modules/.vite` or `server/node_modules/.vitest-cache` (a stale cache caused total test failure once before, see section 6). Not tested.
4. **A Vitest 5.1.2 bug.** The error text itself suggests this as a possibility. Not investigated.

#### Proposed diagnostic steps (none has been done; none is a confirmed fix)

- **Move the repository outside OneDrive** (for example `C:\dev\JobVault`) and use it for a while. This is a *diagnostic* to test hypothesis 1, not a fix: if the failures stop, that is evidence for it; if they continue, hypothesis 1 is weakened. Moving the folder is the user's decision.
- Check whether OneDrive is actively syncing `Desktop` (OneDrive's status icon), or add `server/node_modules`, `server/dist` and `server/.vite*` to a sync exclusion, and compare.
- When mode A happens: before rerunning, record the time, then list processes (`Get-Process mongod,node`), and note whether `server/node_modules/.vite` or `.vitest-cache` changed.
- Try `fileParallelism: false` in `server/vitest.config.ts` (tests hypothesis 2); compare run time and failures over many runs. Not applied.
- Try `npx vitest run --no-cache` or deleting the two cache folders after a failure (tests hypothesis 3).
- Enable MongoMemoryServer debug logging (`DEBUG=MongoMS:*`) when mode B happens.

#### If it recurs

Wait briefly and rerun; do not change source code in response. Save the **full** output (`npx vitest run > out.txt 2>&1`) and **add a row to the log below** with the result of any diagnostic step you tried.

#### Reproduction log

Append every future occurrence and every diagnostic attempt here. Passing runs are not logged individually; only failures and diagnostic attempts are.

| Date | What preceded it | Command | Result | Notes |
|---|---|---|---|---|
| Auth milestone (date not recorded) | Stopped a smoke-test server and its `mongod` | `npm test` | Mode A: 4 of 4 files failed in about 1 s | 7 later runs passed |
| 2026-12-15 | Wrote `jobs.routes.test.ts`, ran typecheck and lint | `npx vitest run src/modules/jobs/jobs.routes.test.ts` (4 times) | Mode A: 1 file failed each time | The next full `npm test` passed (8 files, 129 tests); the same single-file command then passed (23 tests). No source change in between |
| 2026-12-15 | `typecheck`, `lint`, `rm -rf dist && npm run build` | `npm test` (3 times) then `npx vitest run` | Mode A: 8 of 8 files failed each time | Next runs passed with `dist/` present and again with it removed. No source change in between |
| 2026-12-15 | `typecheck`, `lint`, `build`, `rm -rf dist` | `npm test` (first run) | Mode B: `job.model.test.ts` failed with `Instance failed to start within 10000ms`, 9 skipped, 23.8 s | Next 2 runs passed (8 files, 129 tests). No source change in between. Occurred during the documentation update after commit `b79d738` |

### 2.2 First run downloads a large binary
- `mongodb-memory-server` downloads MongoDB 8.3.16 (about 880 MB) into `server/node_modules/.cache/mongodb-memory-server` on the first run. The cache is keyed to the working directory; running the in-memory server from a different directory starts a fresh download. A fresh checkout or CI will need network access and time (`hookTimeout` is 120 s).

### 2.3 Coverage gaps
- No coverage tooling is configured. Unit-level gaps: the error-handler branch for `entity.too.large` (413) is not asserted by a test (the `ZodError` -> 400 `VALIDATION_ERROR` branch is now covered through the Jobs route tests in `server/src/modules/jobs/jobs.routes.test.ts`); `deserializeUser` malformed-ID handling is only covered indirectly; the 409 email-conflict case is tested at service level but not through the HTTP callback.
- The fake Google strategy (`registerFakeGoogleStrategy()` in `server/src/test/auth.ts`, used by `auth.flow.test.ts` and `jobs.routes.test.ts`) registers through global `passport.use('google', ...)`; it relies on each test file running in its own module scope (Vitest isolates modules per file). Do not call it from, or add real-strategy tests to, a file that also exercises the real strategy (`auth.routes.test.ts` uses the real one).

## 3. Security gaps and limitations

- **No rate limiting.** `express-rate-limit` was removed from the project during foundation cleanup. Auth endpoints and the future extraction endpoint are unthrottled.
- **No CSRF tokens.** Protection currently relies on `SameSite=Lax`, `POST`-only logout, and CORS restricted to `CLIENT_URL`. Future state-changing endpoints must use non-GET methods; reassess if the cookie ever moves to `SameSite=None`.
- **ID token signature is not verified by the application** (by design; see `docs/DECISIONS.md` D2). The token comes directly from Google's token endpoint over TLS and the library checks issuer, audience, expiry, state and nonce.
- **`passport-openidconnect` 0.1.2 is an old, low-activity package.** Its source uses the deprecated `new Buffer(...)` API. Consider alternatives (for example `openid-client`) if it causes problems; do not change the documented Passport decision without asking.
- **Cross-site deployment risk (unresolved decision).** The session cookie is `SameSite=Lax`. In local development the client (`localhost:5173`) and API (`localhost:5000`) are same-site, so this works. In production, if the Vercel frontend and the backend host are on different registrable domains, browsers will not send the cookie on cross-site XHR/fetch requests, and login would appear to fail silently. Options (not yet decided): serve both under one parent domain (for example `app.example.com` and `api.example.com`), proxy API calls through the frontend host, or change to `SameSite=None; Secure` with the CSRF implications above. Decide before deployment.
- **Email conflict handling is minimal.** A second Google account that uses an email already registered to another user is rejected with 409 and then shown as a generic login failure. There is no account-linking or recovery flow.
- **No profile refresh.** `name`, `email` and `profilePicture` are fixed at first login. If a user changes their Google email or photo, JobVault does not follow.
- **No account deletion or session listing.**
- **Jobs: regex search does not scale.** Keyword search is an escaped, case-insensitive substring match over `title`, `company`, `location`, `skills` and `description`. No index can serve it, so each search scans every PUBLIC (or own) non-deleted job and, with large `description` values, can get slow somewhere beyond a few thousand jobs. Path forward when needed: a MongoDB `$text` index (whole words only) or Atlas Search (Atlas-only, not testable with `mongodb-memory-server`). Terms are limited to 5 of at most 100 characters and are regex-escaped, so user input cannot cause pattern injection or catastrophic backtracking.
- **Jobs: no rate limiting** on job creation or search. Anyone signed in can create many jobs or run many scans.
- **Jobs: no duplicate detection.** Two users (or one user twice) can publish the same `sourceUrl`; Explore will list each.
- **Jobs: PUBLIC creator identity.** Every signed-in user sees the creator's Google display name and picture on a PUBLIC job (`docs/DECISIONS.md` H6). A user cannot opt out except by making jobs PRIVATE.
- **Applications: a hidden or removed job leaves an unrecognisable card.** When a creator makes a tracked job PRIVATE or deletes it, the tracker keeps the record but gets `job: null` (`HIDDEN_BY_POSTER` or `REMOVED`), so there is no title or company to show (`docs/DECISIONS.md` I1). Users can only recognise the card from their own notes; they can delete it. A snapshot of title and company was declined because it would keep text the creator withdrew.
- **Applications: the creator's reason is a claim, not a finding.** `deletionReason` `FAKE_OR_MISLEADING` is chosen by the job's creator, who can also just delete or hide it. V1 has no reporting or moderation, so trackers are told only that the poster said so. It is never changed after deletion.
- **Applications: hiding is visible but withdrawal timing is not.** A tracker learns that a job is hidden or removed only when they next read their tracker; there are no notifications (V2) and no timestamp or reason beyond the two above.
- **Applications: removing a record of a PRIVATE job is one-way.** After un-bookmarking a job that is now hidden, the user cannot save it again (`404`), because it is not visible to them. The frontend should warn before such a delete.
- **Applications: a save can race "make private".** A bookmark that lands just after the creator hides the job leaves a record that shows `HIDDEN_BY_POSTER`; no content leaks (the check that decides what to show runs on every read), so no locking was added.
- **Applications: dates and history.** `appliedAt` is the only user date (`docs/DATABASE.md` §3 defines no more) and future dates are accepted. There is no history of status changes: only the current status and its `statusUpdatedAt` are kept. Notes are limited to 5000 characters.
- **Applications: dashboard counts are undecided.** Statistics are to be derived from records (`docs/PRD.md` §3.8). Whether an application whose job is hidden or removed still counts as saved, applied or interviewing has not been decided; it matters for the dashboard milestone.
- **Applications: no rate limiting** on bookmarking or updates, same as the rest of the API. One user's tracker size is unbounded.
- **Applications: list sorting is by last status change.** Editing only notes or `appliedAt` does not move a card; a drag between columns does. The Kanban board must group by `status` itself (use `status=` per column, or load up to 100 per page).
- **Jobs: soft-deleted jobs are kept forever.** There is no purge, restore or retention policy. They are invisible to the API but remain in MongoDB with their content.
- **Jobs: offset pagination.** `page`/`limit` can skip or repeat an item if jobs are created or deleted between page requests. The stable `createdAt`+`_id` ordering prevents reordering but not that.

## 4. Technical debt and limitations

- **Nothing after the `initial` commit has been pushed.** The `origin` remote points to the user's GitHub repository (`AnirudhS3110/JobVault`); local `main` is ahead of `origin/main` by every commit made in this project, including auth (`7685d6d`) and Jobs (`3e9fb1b`, `b79d738`). The assistant has not pushed anything; pushing is the user's decision (see `docs/PROJECT_STATUS.md` §2).
- **Database lookup on every authenticated request.** `deserializeUser` loads the user from MongoDB each time a request carries a session. Fine at V1 scale; revisit if it matters.
- **Session store coupling.** `createApp()` needs an established Mongoose connection and cannot be built without one. Tests therefore all start a database, even for health checks.
- **Unique-index timing.** The `users` unique indexes (`googleId`, `email`) are built by Mongoose's default `autoIndex`. Duplicate protection during the first moments of a brand-new database depends on the indexes existing; the service also re-reads on duplicate-key errors. Consider explicit index creation (`Model.init()` or migrations) for deployment.
- **`/api/health` does not check MongoDB**, so a healthy response does not prove the database is reachable.
- **Logging is `console` plus morgan.** No structured logs, no request IDs, no redaction layer (nothing sensitive is logged today, but there is no safeguard).
- **No `returnTo` after login.** The user always lands on `CLIENT_URL`.
- **Type-augmentation lint suppression.** `server/src/types/express.d.ts` uses one `eslint-disable-next-line @typescript-eslint/no-empty-object-type` (declaration-merging idiom for `Express.User`).
- **`passport.authenticate()` returns `any`** in `@types/passport`, so `auth.controller.ts` casts it to `RequestHandler`.
- **TypeScript is pinned to `~6.0.3`** because of the typescript-eslint peer range; revisit when TypeScript 7 is supported.
- **npm install warning:** npm reports `esbuild`'s postinstall script is not covered by `allowScripts`. Everything (tsx, vitest) works, so this is only a warning so far.
- **Platform coverage:** developed and verified on Windows 11 with Node v26.15.0 and npm 11.21.3 only. There is no `engines` field, no CI, and no Docker setup.
- **Line endings:** no `.gitattributes`; Git warns "LF will be replaced by CRLF" on Windows. Harmless but noisy; add `.gitattributes` if it becomes a problem.
- **Docs coverage:** `docs/API.md` documents health, auth, jobs and applications; extraction and dashboard contracts do not exist yet.
- **Jobs now depend on the Application model:** `jobs.service.ts` imports `application.model.ts` to attach the caller's `application` summary (and `applications.service.ts` imports `jobs.service.ts`). It is a model-only dependency with no import cycle, but a change to the Application collection can affect every Jobs list.
- **Product detail not defined in docs:** the "basic user profile" in `docs/PRD.md` §3.1 has no spec beyond what `GET /api/auth/me` returns.

## 5. Pending configuration (needs the user)

None of this exists in the repository or has been done by the assistant. `server/.env` does not exist.

1. **Google Cloud:** create an OAuth consent screen and an OAuth client of type "Web application". Add the authorized redirect URI that exactly matches `GOOGLE_CALLBACK_URL` (local default: `http://localhost:5000/api/auth/google/callback`). If the consent screen is in testing mode, add your Google account as a test user.
2. **MongoDB Atlas:** create a cluster and database user, allow your IP in Network Access, and obtain the connection string for `MONGODB_URI`.
3. **Session secret:** generate at least 32 random characters for `SESSION_SECRET` (for example with Node's `crypto.randomBytes(32).toString('hex')`).
4. **Create `server/.env`** from `server/.env.example` and fill in `MONGODB_URI`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; adjust `CLIENT_URL`, `PORT`, `GOOGLE_CALLBACK_URL` if not using the defaults. Never commit it (it is git-ignored).
5. **Production later:** production values for `CLIENT_URL` and `GOOGLE_CALLBACK_URL`, an additional authorized redirect URI in Google Cloud, HTTPS, and a resolution of the cross-site cookie question in section 3.
6. **Frontend later:** the Axios client must send credentials (`withCredentials: true`) and navigate the browser (not XHR) to `/api/auth/google` to sign in.
7. **Future modules** will need their own configuration: Redis, Gemini API key and a Playwright-capable host for extraction.

## 6. Resolved during development (for context)

- Stale Vitest cache after renaming `Server/` to `server/` caused all tests to fail until `server/node_modules/.vite` was deleted. Resolved; may recur if the folder is renamed again.
- `typescript-eslint` was incompatible with TypeScript 7.0.2; resolved by pinning TypeScript to `~6.0.3`.
