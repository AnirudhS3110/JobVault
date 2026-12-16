# JobVault — Known Issues, Unverified Behavior and Pending Setup

Last updated: 2026-12-16 (the frontend sections run through Stage 9b, which is not committed yet; Stage 8 is recorded in `docs/DECISIONS.md` T10 and is not repeated here; the backend sections are as of the 2026-12-15 backend freeze, HEAD `3f7e90e`, and the three test-only coverage-gap tests of that day are now committed as `ca33fcd`). Backend work is paused for the frontend; every item below that is not marked resolved stays open and is deferred to final integration and deployment (`docs/DECISIONS.md` L1). Items are grouped by how certain we are. "Verified" means observed running; "unverified" means reasoned about or not exercised.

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
- The SIGINT/SIGTERM path in `server/src/server.ts` (close HTTP server, close the extraction queue producer, disconnect MongoDB, 10 s force exit) has not been exercised, because test servers were stopped by killing the process. Behavior on Windows signal handling is untested. The same holds for the worker (`workers/extraction.worker.ts`: let running tasks finish, close the browser and MongoDB, 30 s force exit): its smoke test on Windows ended with an abrupt kill.
- **Status 2026-12-15: deferred.** The planned work (a small `server.ts` refactor into exported start and shutdown functions, shown to the user before applying, and tests of the close order and exit codes) was approved in principle and **not started** because of the backend freeze (`docs/DECISIONS.md` K4, L1). Real signal delivery on Windows would stay unverified even then.

### 1.5 Startup failure paths
- Behavior when `MONGODB_URI` is set but unreachable (process should log `Failed to start server:` and exit 1) is reasoned from the code, not run.
- That `Job.init()`, `Application.init()` and `ExtractionTask.init()` run before the server listens is reasoned from `server.ts`; no test imports it. Deferred together with 1.4.

### 1.6 Redis, Gemini and Chromium (extraction) verification status
- **Run once, on 2026-12-15, on the user's Windows machine, through the opt-in `npm run test:integration` and manual runs:** the BullMQ producer against real Docker Redis 7.4; Playwright against a local fixture server (13 tests); the whole pipeline end to end (API, queue, worker runtime, real Chromium, fixture site, MongoDB, confirm: 3 tests); one real public job page through the real worker components (robots check, Chromium, Gemini primary model). The final integration run was 19 passed, 1 failed (the Gemini primary-model connectivity test timed out after 20 s; the fallback model passed every time; Google-side availability, not a code defect), 4 skipped placeholders.
- **Not re-run since** the dashboard and the later tests were added, and not run at all in the backend-freeze task. They need Docker Redis (`docker compose up -d redis`), Chromium (`npx playwright install chromium`) and the user's Gemini key in `server/.env`.
- **Never verified:** the worker in Docker or on Linux; Chromium sandbox settings on a server; a busy queue (more than one task at once, retries after a real crash); HTTPS through the pinning proxy beyond one real page; Gemini free-tier access or quotas; Redis with a password, TLS (`rediss://`) or a hosted provider. Details: section 3 "Extraction".

### 1.7 Verification status at a glance (2026-12-15)

| Area | Status |
|---|---|
| All backend modules in the default suite (861 tests, in-memory MongoDB, fake Google strategy) | **Tested**; intermittent failures A-D exist (section 2.1) |
| Real Google sign-in (token exchange, claims shape, nonce, redirect URI) | **Never run** (1.1) |
| MongoDB Atlas (connection, network access, indexes at start-up, TLS) | **Never run** (1.3) |
| Production mode (`secure` cookie, `trust proxy`, logging) | **Never run** (1.2) |
| Start-up, shutdown and unreachable-MongoDB paths | **Never run**; tests deferred (1.4, 1.5) |
| Redis, Chromium and Gemini extraction paths | **Run once** locally on 2026-12-15; not re-run; not on a deployed host (1.6) |
| Jobs, Applications and Dashboard endpoints by hand or after a real sign-in | **Never run** (1.1b, 1.1c, section 3 "Dashboard") |
| Frontend against the backend | **Never run.** Stages 1 to 4 exist (2026-12-16) and were exercised only against MSW mocks and a throwaway stub on port 5000 (including a stub imitation of the sign-in redirect chain and cookie). The real sign-in round trip is pending the user's go-ahead (section 1.1, section 5) |

## 2. Test-suite issues

### 2.1 Intermittent Vitest failures (cause unknown; under investigation)

**Status: unresolved and, by the user's decision of 2026-12-15, not being investigated until final integration (`docs/DECISIONS.md` L1). The root cause has not been found, and no fix has been verified.** Four distinct failure modes have been seen (A and B before the Applications milestone, C during the final documentation audit and again twice later, the last time in the handoff re-check on 2026-12-15, D on 2026-12-15 during the freeze task). They may or may not share a cause. A, B and C were never traced to application code: every failing run was followed by passing runs with no source change. **D is different in kind** (a wrong count from the dashboard service, not a start-up or teardown error) and has not been ruled out as a defect in the new dashboard test or code; see below.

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

#### Failure mode C: all tests pass, but two unhandled `MongoClientClosedError` rejections make the run exit 1 (first seen 2026-12-15, after the Applications commits)

- **Exact symptom.** `npm test` printed `Vitest caught 2 unhandled errors during the test run` and exited with code **1** although every test passed:
  ```
  Unhandled Rejection
  MongoClientClosedError: Operation interrupted because client was closed
   ❯ ConnectionPool.closeCheckedOutConnections node_modules/mongodb/lib/cmap/connection_pool.js:315:26
   ❯ ... MongoClient.close ... NativeConnection.doClose ... NativeConnection.close node_modules/mongoose/lib/connection.js:1257:15
  This error originated in "src/app.test.ts" test file. It doesn't mean the error was thrown inside the file itself, but while it was running.
   Test Files  12 passed (12)
        Tests  265 passed (265)
       Errors  2 errors
  ```
  The same error was reported twice, both attributed to `src/app.test.ts` (the 5-test health and error-handling file), in the stack of `mongoose.disconnect()` called by `stopTestDatabase()` at the end of the file.
- **Context.** Third full `npm test` of the audit session, after `typecheck`, `lint`, `build` and `rm -rf dist`; it started 5 seconds after a run that passed (exit 0, 17:37:25 and 17:37:30). The run after it passed (exit 0, 17:37:48) with no source change in between. No source file had been modified since commit `9eb7bde`.
- **Not yet understood.** The error means an operation was still in flight when the Mongoose connection was closed. A **hypothesis, not tested**: `src/app.test.ts` calls `createApp()` three times (once per test), unlike the other test files, which call it once in `beforeAll` and then do much more database work. Each call builds a connect-mongo `MongoStore`, and with its default `autoRemove: 'native'` the store issues an un-awaited `createIndex({ expires: 1 })` on the `sessions` collection as soon as the client connects (`node_modules/connect-mongo/dist/index.mjs`, around lines 187-201). If the last of those is still running when the file's final test ends and `afterAll` calls `mongoose.disconnect()`, the driver aborts it with `MongoClientClosedError`. This would also be harmless in production (the call is fire and forget at startup), but it is not confirmed. Whether this existed before the Applications milestone is unknown: it was simply never observed in earlier runs. `app.test.ts`, `app.ts` and `session.ts` are not changed by that milestone apart from `app.ts` mounting one more router.
- **Consequence.** A passing summary can still come with exit code 1 here, so CI or a script that checks the exit code would fail; read the `Errors` line, not only the test counts.
- **Full output** of the failing run was saved at `C:\Users\HP\AppData\Local\Temp\claude\s\573854361240\scratchpad\audit-test-2.txt` (a temporary session folder that may be cleared; the excerpt above is the relevant part).

#### Failure mode D: an assertion failed in the dashboard service tests (first seen 2026-12-15, backend freeze documentation task)

- **Exact symptom.** One of three consecutive `npm test` runs exited 1 with `Test Files 34 passed (34)` and `Tests 860 passed, 1 failed (861)`. The failing test was `src/modules/dashboard/dashboard.service.test.ts` > `getDashboard` > "ignores other users' application records":
  ```
  AssertionError: expected { saved: +0, applications: +0, …(2) } to deeply equal { saved: +0, applications: 1, …(2) }
    at src/modules/dashboard/dashboard.service.test.ts:110:27
  ```
  The test creates one `APPLIED` application for user A and three for user B (`SAVED`, 2 x `INTERVIEW`), then asks for A's dashboard; it expects `applications: 1` and got `0`. No MongoDB, start-up or teardown error was printed (the run was made with `--reporter=json`, so only the structured result was kept; the failing test took 153 ms where the same test took about 20-60 ms in the other runs; the nine dashboard service tests together took 517 ms in the failing run against 278 ms and 258 ms in the passing ones; the three runs each took 20-24 s of wall time, much slower than the 6-7 s of the earlier plain runs, so the machine was probably busy, which is a guess, not a finding).
- **Context.** HEAD `3f7e90e`; two uncommitted test-only files; the run came right after `typecheck`, `lint` and `build` in the same shell command and was the second of three consecutive runs (runs 1 and 3 passed, 861 of 861). The same 9 dashboard service tests had passed in every earlier run (the three runs after the dashboard commits, and the runs before them: 858 tests each).
- **Cause unknown.** Not investigated (backend freeze). It is **not** shown to be an infrastructure problem: the expected record is missing from the count, which could be a test-isolation race (for example `clearTestDatabase()` in `beforeEach` racing a write), a read of the wrong data, or a real defect in `getDashboard`. When backend work resumes, the first step is to loop `npx vitest run src/modules/dashboard/dashboard.service.test.ts` (and the full suite) many times and keep the full output of any failing run.
- **Consequence.** Until it is understood, do not treat a green dashboard run as proof the aggregation is race-free.

#### Failure mode E (candidate, **unconfirmed**): default test timeouts and "failed to start forks worker" on a busy machine (first seen 2026-12-16, `docs/TEST_PLAN.md` Phase 1, HEAD `fc22bc8`)

Recorded from one occurrence on each side; it may be the same cause as mode B or a different one, and it may not be a separate mode at all. Nothing was investigated or changed. Full evidence and context (machine load, which commands were run): `docs/TEST_RESULTS.md`, Phase 1.

- **E1, server.** In the first `npm test` of the session two tests failed with `TestTimeoutError: Test timed out in 5000ms`: `src/config/env.test.ts:20` ("REDIS_URL > is optional: the API starts without Redis configured") and `src/modules/extraction/guarded-http.test.ts:321` ("keeps certificate verification on: an untrusted certificate is a network error"). The same run also had 13 files in mode B (`Instance failed to start within 10000ms`, 277 tests skipped) and took 71 s instead of about 9 s (import time 75% of the run). It did not recur in the three following runs (one of those was mode C, two were fully green).
- **E2, client.** `npm test` in `client/` (in place, in the OneDrive folder) exited 1 with 24 of 67 files failed and 157 of 703 tests failed, in 493 s. 81 of the failures were `TestTimeoutError` (79 of them at 5000 ms); the rest were Testing Library "Unable to find role ..." errors, which fit slow rendering but were not investigated. Three of the 70 test files never ran at all: `src/features/auth/auth-api.test.ts`, `auth-routes.test.tsx` and `session.test.ts` reported `[vitest-pool]: Failed to start forks worker` (3 unhandled errors), and the log also has `Timeout terminating forks worker` lines. The same code with `npx vitest run --maxWorkers=3` passed: 70 files, 740 tests, 0 timeouts, 0 worker-start errors. No "Failed to resolve import" and no mode A appeared in any client run.
- **Context when it happened:** the machine was busy (about 2.4 to 2.8 GB of 16 GB RAM free; browsers, VS Code, Microsoft Defender and OneDrive running; the API, the worker, the Vite dev server and Docker Redis running). The repository is inside OneDrive. This is context, not a finding.
- **First comparison (2026-12-17, `docs/TEST_RESULTS.md` Phase 1, "Quiet-machine server runs"):** after the user closed the browsers, paused OneDrive (reported, not verified) and stopped the worker, three consecutive server runs were all green (861 of 861, none of modes A to E). This is consistent with load or sync contention but is not proof: four conditions changed together, two of the four busy-machine runs were also green, and the client suite was not rerun on the quiet machine. Related diagnostics are already listed under "Proposed diagnostic steps" below (OneDrive, `fileParallelism: false`, `--maxWorkers`).

#### Hypotheses (NONE confirmed)

1. **OneDrive sync or antivirus file locking.** The repository is under `OneDrive\Desktop`; freshly written files (new tests, `dist/`) might be briefly locked or re-stamped while Vitest loads them or `mongod` starts. **This is only a hypothesis, not a confirmed cause.** Not tested.
2. **Parallel `mongod` start-up contention.** Each test file starts its own in-memory MongoDB (`server/src/test/database.ts`), so a full run launches 8 `mongod` processes at once. This could explain mode B; it does not obviously explain mode A, which also failed with a single test file (one `mongod`) and before any database was reached.
3. **A stale or half-written Vitest/Vite cache** under `server/node_modules/.vite` or `server/node_modules/.vitest-cache` (a stale cache caused total test failure once before, see section 6). Not tested.
4. **A Vitest 5.1.2 bug.** The error text itself suggests this as a possibility. Not investigated.
5. **Teardown race in mode C** (see its section): closing the Mongoose connection while a session-store operation is still running. Not tested; would be checked by awaiting the session store's readiness before `createApp()` returns or in the test's `afterAll`, which would be a code or test change and was deliberately **not** made.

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
| 2026-12-15 | `typecheck`, `lint`, `build`, `rm -rf dist`, then a passing `npm test` (12 files, 265 tests, exit 0) | `npm test` (second run), HEAD `7dcbc6a` | Mode C: 12 files and 265 tests passed, but `Errors  2 errors`: two `MongoClientClosedError: Operation interrupted because client was closed` attributed to `src/app.test.ts`; **exit code 1**, 3.9 s | Rerun once: passed (exit 0, no errors). No source change in between and none made in response. Run 1 of the same session also passed |
| 2026-12-15 (extraction milestone) | Had just created a new test file each time: `extraction.routes.test.ts` (2 runs), `gemini.*.test.ts` (2 runs, several files at once; the error was `Cannot read properties of undefined (reading 'config')` at the first `describe`), `guarded-proxy.test.ts` (2 runs, also with `--pool=forks`), `page-fetcher.integration.test.ts` (2 runs), `extraction.e2e.integration.test.ts` (1 run) | `npm test -- <path>`, `npx vitest run <path>`, `npm run test:integration -- <name>` | Mode A (same "failed to find the runner" text, or the `config` variant): the new file reported `0 test` | In every case a later run of the same command passed or ran normally, but not always without edits in between (for the route file I fixed a real test bug first). Files that failed together run singly passed. Seems to hit **newly created test files on their first one or two runs**; not seen on existing files in the full suite (32 files, 840 tests passed). Cause still unknown. Not caused by `dist/` or the new dependencies (it happened before they were installed) |
| 2026-12-15 (priority 6, stage A) | `typecheck`, `lint` and `build` (writes `dist/`) in the same shell command; dashboard module and its 18 tests just added, `app.ts` now mounts one more router; HEAD `6fc1b00` | `npm test` (first of three consecutive runs) | Mode C: 34 files and 858 tests passed, but `Errors  2 errors`, two `MongoClientClosedError: Operation interrupted because client was closed` attributed to `src/app.test.ts` (stack: `mongoose.disconnect()` -> `MongoClient.close`); **exit code 1**, 7.1 s | Runs 2 and 3 passed (exit 0, no errors) with no change in between; none made in response. Same circumstances as the 2026-12-15 audit row: first `npm test` after a `build`. The first full run of this session (before any change, no build) passed. Cause still unknown; the mode C hypothesis (un-awaited session-store `createIndex` vs `app.test.ts` calling `createApp()` three times) is untested. Full output kept at `C:\Users\HP\AppData\Local\Temp\claude\s\838432494027\scratchpad\a-run-1.txt` (temporary folder) |
| 2026-12-15 (backend freeze task) | `typecheck`, `lint`, `build` in one shell command; HEAD `3f7e90e`, two uncommitted test-only files (3 new tests, 861 in total) | `npx vitest run --reporter=json` (second of three consecutive runs) | **Mode D (new):** 34 files, 860 passed, **1 failed**: `dashboard.service.test.ts` "ignores other users' application records", `expected applications 1, got 0` (assertion at line 110); exit 1; no start-up or teardown error | Runs 1 and 3 passed (861 of 861). **Not investigated** (backend freeze) and nothing changed in response. Not shown to be infrastructure-only: the assertion itself failed. The machine looked busy (all three runs took 20-24 s against 6-7 s earlier). Structured result kept at `C:\Users\HP\AppData\Local\Temp\claude\s\838432494027\scratchpad\final-2.json` (temporary folder; the failure text is quoted in §2.1 mode D) |
| 2026-12-16 (`TEST_PLAN` Phase 1, busy machine, in place in OneDrive) | Nothing special; first `npm test` of the session; the API, worker, Vite dev server and Docker Redis were running | `npm test` in `server/` (run 1 of 4), and `npm test` in `client/` | **Server, mode B plus candidate mode E:** 15 files and 2 tests failed (13 files `Instance failed to start within 10000ms`; two tests timed out at 5000 ms: `env.test.ts:20`, `guarded-http.test.ts:321`); 71 s. **Client, candidate mode E:** 24 of 67 files failed, 157 tests, 3 files never started (`Failed to start forks worker`) | Server runs 2 to 4: mode C (3 errors, exit 1), then two green runs (861 of 861). Client rerun with `--maxWorkers=3`: 70 files, 740 tests passed. Nothing changed in response. Output kept in `%TEMP%\jv-phase1\` (temporary). Details: `docs/TEST_RESULTS.md` Phase 1 |
| 2026-12-15 (handoff re-check) | `typecheck`, `lint`, `build` for `server/` and `lint`, `build` for `client/` in earlier commands; HEAD `3f7e90e`, two uncommitted test-only files | `npm test` (third of three consecutive runs) | **Mode C again:** 34 files, 861 passed, but `Errors  1 error`: one `MongoClientClosedError: Operation interrupted because client was closed` (stack: `mongoose.disconnect()` -> `MongoClient.close`) attributed to `src/app.test.ts`; **exit code 1**. This time one error, not two | Runs 1 and 2 passed (exit 0, 861 of 861). **Not investigated** (backend freeze); nothing changed in response. The mode C hypothesis (un-awaited session-store `createIndex` vs `app.test.ts` calling `createApp()` three times) is still untested. Output kept in the session's temporary folder only |

### 2.2 First run downloads a large binary
- `mongodb-memory-server` downloads MongoDB 8.3.16 (about 880 MB) into `server/node_modules/.cache/mongodb-memory-server` on the first run. The cache is keyed to the working directory; running the in-memory server from a different directory starts a fresh download. A fresh checkout or CI will need network access and time (`hookTimeout` is 120 s).

### 2.3 Coverage gaps
- **No coverage tooling is installed and no coverage number exists.** `@vitest/coverage-v8@5.1.2` (its peer dependency is exactly `vitest 5.1.2`) was proposed, with a `test:coverage` script and a `coverage` block in `vitest.config.ts`, but backend work was frozen before the user approved installing it. Deferred (`docs/DECISIONS.md` L1).
- **Three documented gaps were closed on 2026-12-15 by tests that are written and passing and were committed as `ca33fcd` on 2026-12-16:** the 413 `PAYLOAD_TOO_LARGE` branch of the error handler (a body over 1 MB, through the real app, in `jobs.routes.test.ts`); `deserializeUser` with a malformed user id in the session (now covered through HTTP in `auth.flow.test.ts`: the request is signed out, not an error); the 409 email-conflict case through the HTTP callback (`auth.flow.test.ts`: redirect to `/login?error=auth_failed`, no cookie, no session, no new user). Each was mutation-checked once. They changed no source file.
- **Gaps that remain** (not exhaustive, since there is no coverage report): `server.ts` start-up and shutdown paths (no test imports or runs it); the worker entry `workers/extraction.worker.ts`; `config/database.ts` against anything but `mongodb-memory-server`; production-mode behaviour; everything that the opt-in integration suites cover is outside `npm test`.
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
- **Dashboard: counts decided, with limits (`docs/DECISIONS.md` K1-K3).** Applications whose job is hidden or removed still count (they stay on the tracker), so a user keeps seeing a withdrawn job in their totals until they delete the card. `interviews` is "INTERVIEW now", not "ever interviewed", because no status history is kept. The two reads behind `GET /api/dashboard` (applications, jobs) are not one snapshot. The endpoint has only been exercised by automated tests (in-memory MongoDB, fake Google sign-in), not against Atlas or after a real sign-in, and it is unthrottled like the rest of the API.
- **Applications: no rate limiting** on bookmarking or updates, same as the rest of the API. One user's tracker size is unbounded.
- **Applications: list sorting is by last status change.** Editing only notes or `appliedAt` does not move a card; a drag between columns does. The Kanban board must group by `status` itself (use `status=` per column, or load up to 100 per page).
- **Jobs: soft-deleted jobs are kept forever.** There is no purge, restore or retention policy. They are invisible to the API but remain in MongoDB with their content.
- **Jobs: offset pagination.** `page`/`limit` can skip or repeat an item if jobs are created or deleted between page requests. The stable `createdAt`+`_id` ordering prevents reordering but not that.

### Extraction (implemented 2026-12-15)

Limitations and unverified assumptions (`docs/DECISIONS.md` section J). Items that were only assumptions before are updated with what the integration runs showed.

- **LinkedIn automatic extraction is unsupported in V1, by decision.** LinkedIn URLs (and `lnkd.in`) are refused with `SITE_RESTRICTED` before any task is created; users add those jobs manually. The restriction must not be weakened to improve coverage. Other sites that disallow automated access in `robots.txt`, and any site where `robots.txt` cannot be read reliably, are refused the same way, so some sites will always need manual entry. Sites with no `robots.txt` (404 or 410) are treated as unrestricted.
- **LinkedIn availability was probed once, before the decision.** Two plain unauthenticated requests to a user-supplied LinkedIn job URL returned HTTP 200 with a login-oriented page and then an empty body; the reason for the empty body is unknown. Nothing further was requested and no extraction quality was assessed.
- **`Crawl-delay` is not honoured individually.** The worker loads one page per task and applies a global rate limit, but it does not read per-site `Crawl-delay` values.
- **Gemini availability is outside our control, and quotas are unverified.** The user-supplied model IDs `gemini-3.8-flash` (primary) and `gemini-3.5-flash-lite` (fallback) were called with the user's key on 2026-12-15 and both exist. The primary returned `503 UNAVAILABLE` ("high demand") and later a 15 s timeout in the first runs, then answered normally (including a real extraction that used it); the fallback answered every time. No assumption is made about free-tier access, quotas, or that the two models have separate quotas: check your own Google AI Studio project. The fallback chain exists for exactly this.
- **Page text sent to Gemini leaves the system.** Only up to about 20,000 characters of public page text, with no URL and no user data, but it is sent to Google when AI is enabled. Extraction works without it.
- **Verified by opt-in integration runs on 2026-12-15 (Windows 11, Docker Redis 7.4, Chromium from Playwright 1.66):** the BullMQ producer against real Redis; the whole pipeline (API, queue, worker runtime, real Chromium, local fixture site, MongoDB, confirm); redirects, PDFs, downloads, slow pages and blocked subresources in real Chromium; and one real public job page. **Not verified:** HTTPS through the pinning proxy (`CONNECT` is only tested with a plain TCP tunnel; real HTTPS pages worked in the one real-page run), graceful worker shutdown on `SIGTERM` (Windows kills the process abruptly in the smoke test), running the worker in Docker or on a Linux host, Chromium sandbox settings on a server, and anything about a busy queue (concurrency above one task, retries after a real crash).
- **No global rate limiting yet.** Extraction is limited to 2 unfinished tasks and 20 tasks per 24 hours per user, enforced in its service. Every other endpoint is still unthrottled.
- **Extracted text is untrusted.** Extracted fields come from arbitrary web pages and are returned for the user to review. The frontend must render them as plain text.
- **Company is only read from structured data.** Without schema.org `JobPosting` data the company is `null` unless Gemini finds it in the page text; `og:site_name` is deliberately not used because on job boards it names the board. `applicationUrl` is never extracted automatically (an "Apply" link is too easy to get wrong); the user pastes it.
- **Redirected pages are requested twice** (see `docs/DECISIONS.md` J10): once by our redirect check, once by the browser. Pages without redirects are requested once.
- **Subframe navigations are checked by the URL guard only**, not against `robots.txt` (an iframe is not the page being extracted).
- **Large or heavy pages:** HTML is read up to about 2 MB and a task may transfer at most 15 MB through the proxy; text sent to Gemini is capped at about 20,000 characters, so a very long posting may lose its tail for AI purposes.
- **A running worker consumes the real `extraction` queue.** Any worker connected to the same Redis takes jobs from tests that use that queue (the Redis producer integration test). Stop workers you start; on Windows, killing the `npx` shell does not stop the Node process under it. The end-to-end test uses a unique queue name and is not affected.
- **Gemini primary model was unreliable on 2026-12-15** (503 "high demand", then 20 s timeouts; the fallback answered every time), so `npm run test:integration` fails its primary-model connectivity test while that lasts. Not a code defect.
- **Per-task expiry vs MongoDB cleanup.** Expired tasks are hidden by the application immediately but removed by MongoDB's TTL monitor later; a short delay before deletion is expected.

## 4. Technical debt and limitations

- **Nothing after the `initial` commit has been pushed.** The `origin` remote points to the user's GitHub repository (`AnirudhS3110/JobVault`); local `main` is ahead of `origin/main` (still at `d497706 initial`) by every commit made in this project: 19 commits at HEAD `242b86a` (13 at `3f7e90e`, the two frontend Stage 1 commits `84f2378` and `a00629b`, and `ca33fcd`, `18ae628`, `1252081`, `242b86a`), including auth (`7685d6d`, `e574ca9`), Jobs (`3e9fb1b`, `b79d738`), Applications (`9eb7bde`, `7dcbc6a`), extraction (`a63f312`, `6fc1b00`) and the dashboard (`0d1857a`, `3f7e90e`). The assistant has not pushed anything; pushing is the user's decision (see `docs/PROJECT_STATUS.md` §2).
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
- **Docs coverage:** `docs/API.md` documents health, auth, jobs and applications as built; extraction and the dashboard are documented there as built.
- **Stale comment in source:** `server/src/config/database.ts` still says `connectDatabase` is "Not called during server startup yet; the first database-backed feature will wire it in", but `server.ts` has called it since authentication. Documentation-only inaccuracy in a code comment; not fixed because this audit did not touch application source.
- **`client/` has the Stage 1 foundation, Stage 2 authentication and Stage 3 shell and design system (2026-12-16; committed as `1252081` and `242b86a`).** It has Tailwind 4, the `@/` alias, shadcn/ui (one component, `button`), TanStack Query, an Axios API client with `ApiError`, validated env config, a router with a layout, a login page, route guards, logout, a temporary signed-in home page and a not-found page, and a test stack (Vitest, Testing Library, MSW). No feature page beyond sign-in exists yet. Verified (see `docs/PROJECT_STATUS.md` §13): typecheck, lint, build and 96 tests; 7 mutation checks; a real browser run of the sign-in, reload, logout and `auth_failed` flows against a **throwaway stub** of the API on port 5000. **Never run against the real backend, real Google sign-in or a deployed host.** Frontend limitation by design (`docs/DECISIONS.md` N1): the global 401 handler only sees calls made through TanStack Query, so every API call must use `useQuery` or `useMutation`. Every signed-out visit logs one expected 401 for `GET /api/auth/me` in the browser console (the API's normal "signed out" answer). shadcn's `cn` helper comes from the `cn` npm package (shadcn-ui organisation), not `clsx` + `tailwind-merge` (`docs/DECISIONS.md` M12). Plan for the remaining stages: `docs/FRONTEND_ROADMAP.md`.
- **Environment validation throws at import time.** `server/src/config/env.ts` throws an `Error` with the list of invalid variables when it is first imported; the process then exits through the uncaught exception. There is no `process.exit` call, and any test or tool that imports app code without the variables set fails at import.
- **Jobs now depend on the Application model:** `jobs.service.ts` imports `application.model.ts` to attach the caller's `application` summary (and `applications.service.ts` imports `jobs.service.ts`). It is a model-only dependency with no import cycle, but a change to the Application collection can affect every Jobs list.
- **Product detail not defined in docs:** the "basic user profile" in `docs/PRD.md` §3.1 has no spec beyond what `GET /api/auth/me` returns.

### Frontend Stage 3 (shell and design system, 2026-12-16)

- **Not verified:** screen readers; browsers other than Chromium; real devices and touch; a real Google profile picture loading with `referrerPolicy="no-referrer"`; a one-frame flash of the wrong theme on first paint for a saved dark theme (the theme is applied in `main.tsx` before render, not by an inline script); contrast outside the 80 pairs checked; target sizes beyond the menu button and one nav row. No automated accessibility checker until Stage 9.
- **Not done, left to Stage 9:** moving focus to the new page and announcing it on a route change; per-route document titles; code splitting. The JS bundle is 671 kB (Vite warns above 500 kB). **(Focus and titles were done in Stage 9a, `docs/DECISIONS.md` U1-U2; code splitting was done in Stage 9b, `docs/DECISIONS.md` V1-V2.)**
- **Single navigation item.** The sidebar lists only "Home" until Stage 5, by design (no dead links), so it looks sparse.
- **Dev-only noise.** In development the TanStack Query devtools button and Vite's devtools button float over the bottom corners (one overlaps the user email in the sidebar footer), and opening `/dev/components` directly logs React Router's "No HydrateFallback element" warning. Neither exists in a production build.
- **Fontsource subsets.** All Literata and Instrument Sans subsets (including cyrillic, greek and vietnamese) are copied to `dist/assets`; browsers download only those a page's characters need (not measured).
- **`aria-disabled` pagination buttons** stay focusable at the ends of a list on purpose; a later stage that uses `Pagination` should confirm screen-reader behaviour.
- **Test runner flakiness reached the client** (`docs/DECISIONS.md` O17, mode A below): new client test files failed 2-6 consecutive runs with "failed to find the runner", then passed; full suites were green three times in a row. Not investigated.

### Frontend Stage 4 (dashboard, 2026-12-16)

- **Browser check done later (Stage 5 session):** dashboard screenshots at 390, 820 and 1440 px were looked at, no overflow at three widths in both themes, and at 1280 px the seven lanes fit one row with the "Assessment" tab fitting (127 px lane, 103 px tab). **Not verified:** the real backend, so the numbers are never compared with real data and the response shape rests on `docs/API.md`; screen readers; other browsers; real devices. Stages 5 and 6 must add tests that `['dashboard']` is invalidated after save, status change and delete: until then a revisit within 30 s shows cached numbers.
- **The OneDrive copy cannot run the tests or the build** for files written in the last hour ("Failed to resolve import", a different package each run; `docs/DECISIONS.md` P9). Everything was run from a copy outside OneDrive. This supports the OneDrive hypothesis in section 2.1 (still a hypothesis); moving the repository outside OneDrive is the user's call.
- **Duplicated numbers.** Saved and Interviews appear in the panel and again as lanes (the API gives both). Accepted.
- **The empty state has no action** — fixed in Stage 5 ("Explore jobs").
- **(Resolved in Stage 9a, `docs/DECISIONS.md` U3: a boundary around the shell's page area and one at the root.) No error boundary on any route.** The dashboard validates its response (P5) so it cannot crash a render; other pages that cast their data would still show React Router's default error page on a wrong shape.
- **Bundle** 690 kB (Vite warns above 500 kB); code splitting is Stage 9.

### Frontend Stage 5 (Explore Jobs, 2026-12-16)

- **Not verified:** the real backend and Atlas (everything ran against MSW and a throwaway stub); how the server's search matches real data; real Google profile pictures (the https-only rule has no test: jsdom never loads the image); screen readers; other browsers; real devices; the dark and 820 px layouts of Explore were checked for overflow only, not looked at; several taken screenshots (search, no match, markup, long title) were not looked at. Details: `docs/PROJECT_STATUS.md` section 13.
- **(Resolved in Stage 6, `docs/DECISIONS.md` R3: un-saving now always asks.) Un-saving a job that is still "Saved" but has notes asks nothing** (`docs/DECISIONS.md` Q5): Explore does not know about notes, and removal deletes them for good. A "Saved" job can only have notes if the user added them in the tracker (Stage 6), so this gap opens with Stage 6; Stage 6 should decide whether the list needs a notes indicator or whether un-saving belongs to the tracker only.
- **(Resolved in Stage 6, R10: the back link keeps them.) "Back to Explore" drops the search and page** (it links to `/explore`); the browser's back button keeps them.
- **The sidebar does not mark "Explore" as current on a job page** (it matches one path).
- **(Resolved in Stage 6, R10.) No "Open in tracker" link** until Stage 6 adds the route.
- **The OneDrive copy fails in place** (8 of 22 test files at the start of the session; section 2.1, `docs/DECISIONS.md` Q11). Checks ran from a scratch copy; moving the repository out of OneDrive is the user's call.
- **A save from another tab or device is only seen after the 30 s cache expires or a refetch** (no live updates in V1).
- **Bundle** 717 kB (Vite warns above 500 kB); code splitting is Stage 9. **`fetchDashboard` still has its own response check** instead of `parseResponse` (not changed to avoid touching Stage 4).

### Frontend Stage 6 (Bookmarks and Application Tracker, 2026-12-16)

- **Not verified:** the real backend and Atlas (every response comes from MSW or a throwaway stub that follows `docs/API.md` and the server source I read once); real Google sign-in; **real touch devices** (a touch emulation in Chromium was used: grip hidden, menu by tap); **screen readers**, including the drag announcements (only the announcement text was read from the live region); browsers other than Chromium; Safari's date input; behaviour with hundreds of records in one lane beyond the 101-card test; very slow networks. About half the screenshots taken were not looked at (list in `docs/PROJECT_STATUS.md` section 13).
- **Dragging to a far lane is imprecise:** the board autoscrolls near its edge and the default pace is quick even at acceleration 4. Reachable (checked: Rejected), but the menu or the keyboard is the precise way. Not tuned further.
- **Touch users cannot drag** by design (the grip is hidden on touch screens so swiping scrolls the board); they use the card menu.
- **No live updates:** a change made in another tab or device shows after the 30 s cache expires or after any change here. A move of a card that was removed elsewhere says so and drops it.
- **A lane of more than 100 cards** loads 100 at a time; a very long lane is a long page (no virtualisation).
- **The applied date is read in UTC** like every date in the app; a person far from UTC who sets "today" late in the evening sees the same calendar day they typed, but the server stamps the first Applied move at its own "now" in UTC.
- **The sidebar does not mark Tracker or Explore on `/jobs/:id`** (a job page can be reached from both).
- **The OneDrive copy still cannot run the tests or the build in place** (15 of 31 files failed at the start of this session, section 2.1).
- **Bundle** 828 kB (Vite warns above 500 kB); code splitting is Stage 9.

### Frontend Stage 7 (My Contributions, 2026-12-16)

- **Not verified:** the real backend and Atlas (PATCH and DELETE answer from a fake and a stub that follow `docs/API.md` and the server source read once); what other accounts see after a job is hidden or deleted (simulated); screen readers; other browsers; real devices; very long lists.
- **No counts on the filter and no count of people who track a job:** the API gives only the total of the current filter and no tracker headcount, so the page claims neither.
- **Saves are not optimistic** (the person has just confirmed and the answer may be a refusal); the list reloads after each change.
- **Delete cannot be undone:** removal and "fake or misleading" are permanent for the creator ("Make private instead" is offered in the same dialog). There is no restore in V1.
- **The shared form was built for editing first:** a new form starts with no visibility chosen (Stage 8 relies on this); `lib/calendar-date` duplicates Stage 6's `isRealDate` and `toDateInput` (a later cleanup could point them at one place).
- **The OneDrive copy still cannot run the tests or the build in place** (38 of 38 files failed at the start of this stage, section 2.1).
- **Bundle** 882 kB (Vite warns above 500 kB); code splitting is Stage 9.

### Frontend Stage 9a (profile and polish, 2026-12-16)

- **Not verified:** the real backend; a real Google picture loading with `referrerPolicy="no-referrer"` (the https-only and no-referrer rules are tested with an `Image` stand-in and in the browser with a stub that has no picture); screen readers, so whether the focus move on navigation is announced well is untested; browsers other than Chromium; real devices; **colour contrast of the new profile tab and panel** (the contrast script of `docs/DECISIONS.md` O2 was not re-run; they use existing tokens); a crash inside the providers above the router (neither boundary covers it).
- **Automated accessibility checks cover structure, not contrast.** `axe-core` runs in jsdom with `color-contrast` off, and `region` off for the open user menu (Radix portals it outside the landmarks). Only the profile, dashboard, sign-in, not-found, open menu, open drawer and the two crash screens are covered; the other pages are the 9b sweep.
- **Titles are static.** Every job page is titled "Job" (the route matches before the job loads).
- **Focus lands on `main`, not a heading, on the job page until the job loads** (its heading depends on the data). Focus is also not moved when a page changes only its query string or hash, by design.
- **The profile page shows data frozen at first sign-in** (section 3 "No profile refresh"); it says so and has nothing to edit.
- **`CreatorBadge` still has its own copy of the picture rule and of `initials()`**; `UserAvatar` (profile page and user menu) has the same logic. A later cleanup could join them.
- **The favicon is a simpler vault door than the wordmark's icon.**
- **Crash screens were looked at only through a scratch-only build** with a `?crash` hook on the dashboard (not in the repository); in the repository no real page can be made to throw because responses are validated.
- **The one-frame wrong-theme flash for a saved dark choice stays** (an inline script is ruled out by O2); the `color-scheme` meta helps only people on the System setting.
- **The OneDrive copy still cannot run the tests or the build in place** (37 of 59 files failed at the start of this stage, section 2.1).
- **Bundle** 887 kB (Vite warns above 500 kB); code splitting is 9b. **(Resolved in 9b: the warning is gone and no chunk is over 500 kB; see the 9b section below for what that does and does not mean for the first load.)**

**Resolved by Stage 9b (`docs/DECISIONS.md` V):** the profile tab and panel colours were re-measured and pass (V8); the other pages now have `axe-core` checks (V3); the "no route has an error boundary" comments were corrected (V7). **Still open from 9a:** titles are static; focus lands on `main` on the job page until the job loads; `CreatorBadge` duplicates `UserAvatar`'s picture rule and `initials()`; the favicon is a simpler door; the theme flash; crash screens were seen only through a scratch-only hook.

### Frontend Stage 9b (code splitting, accessibility and responsive sweep, one motion, 2026-12-16; not committed)

- **Not verified:** the real backend; **screen readers** (nothing about how focus moves, the load screen, the moved-card ring or any dialog is announced was heard); browsers other than Chromium; real devices and touch (emulated widths only); the real network (no throttling and no Lighthouse run, so the cost of the first load on a slow connection is unmeasured).
- **The first load is still large.** Every visit downloads 692 kB raw (221 kB gzip) of JavaScript and a first visit to one page 694 to 825 kB raw (tracker the most, because of dnd-kit). Only the page code (about 214 kB) moved out; the libraries dominate (react-dom 206 kB, react-router 93, zod 90, axios 58, dnd-kit 45, hookform-resolvers 44, alert-dialog 44). Cutting further means swapping or trimming libraries, which was not in scope.
- **A page chunk that cannot be fetched shows a "This page couldn't load" screen with a Reload button** (the user's choice: no automatic reload). After a new deploy, a tab opened before it can hit this once on its first visit to a page it had not loaded yet; the console has the cause.
- **The open user menu at 1440 px makes axe report `aria-hidden-focus`, `landmark-one-main` and `page-has-heading-one`.** They come from Radix hiding the rest of the page while a menu is open; they are not a page defect and the jsdom test for the menu keeps `region` off for the same reason (U6).
- **jsdom cannot judge colour contrast or label-in-name.** `label-content-name-mismatch` found a real defect (V4.2) only in the real browser. Contrast is checked by the O2 script and by axe in the real browser, not by the test suite, so a colour change that breaks contrast will not fail `npm test`.
- **One moved-card ring may be skipped when two moves are in flight at once:** TanStack runs a per-call `mutate` callback only for the latest call. The move itself is unaffected. Under reduced motion the ring does not fade; it stays for the same 2 seconds and disappears.
- **A shadcn-generated file was edited:** `components/ui/button.tsx` (the destructive variant's tint, for contrast, V4.3). Regenerating the component with the shadcn CLI would undo it.
- **11 of the 23 states' screenshots were not looked at** (Add job start, progress and manual, Explore empty, error and no-match, another person's job, sign-in, not found, the sheet of an unavailable job, the open user menu). They passed the overflow and axe checks. One cosmetic point was seen and left: in the tracker sheet at 390 px the host name under "Original posting" wraps to a second line with the icon at the far right.
- **Test suite under load.** A full `npm test` on this machine needs `--maxWorkers=3` to avoid timeouts when other programs are busy, and the `add-job-resume` polling test ("checks every 2 seconds, then a little less often...") fails in full runs under load, **also on the commit before 9b** (695 of 696 on an export of `HEAD`); it passes alone and passed in both final runs. It counts requests against a fake clock; it was not changed. The OneDrive copy still cannot run the tests in place (47 of 67 files failed in this stage).
- **Left open on purpose (the user chose to fix the stale comments only):** `fetchDashboard` has its own response check instead of `parseResponse`; `CreatorBadge` duplicates `UserAvatar`'s picture rule and `initials()`; `lib/calendar-date` duplicates the tracker's `isRealDate` and `toDateInput`; the job page's focus lands on `main` until the job loads.

## 5. Pending configuration (needs the user)

None of this exists in the repository or has been done by the assistant. (Corrected 2026-12-16: `server/.env` **does** exist on the user's machine, git-ignored, created by the user; the assistant has never read it, so whether it holds working values is unknown.)

**Status 2026-12-16 (reported by the user, not verified by the assistant):** the user created a Google OAuth client of type "Web application" (name `JobVaultClient`) with authorized JavaScript origin `http://localhost:5173` and authorized redirect URI `http://localhost:5000/api/auth/google/callback`, and says they have put `MONGODB_URI`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `SESSION_SECRET` into `server/.env`. The assistant did not read that file, did not start the backend and has not tested any of these values, so items 1-4 below are **configured as reported but still unverified**: nothing has connected to Atlas or to Google yet. Still to confirm by the user: the consent screen is in testing mode with their Google account listed as a test user, the Atlas network access list contains their IP, and `GOOGLE_CALLBACK_URL` in `server/.env` is either unset (default) or exactly the redirect URI above. The first real check is the manual sign-in in section 1.1, which connects to the user's Atlas database and therefore needs the user's go-ahead before the assistant starts the backend.

1. **Google Cloud:** create an OAuth consent screen and an OAuth client of type "Web application". Add the authorized redirect URI that exactly matches `GOOGLE_CALLBACK_URL` (local default: `http://localhost:5000/api/auth/google/callback`). If the consent screen is in testing mode, add your Google account as a test user.
2. **MongoDB Atlas:** create a cluster and database user, allow your IP in Network Access, and obtain the connection string for `MONGODB_URI`.
3. **Session secret:** generate at least 32 random characters for `SESSION_SECRET` (for example with Node's `crypto.randomBytes(32).toString('hex')`).
4. **Create `server/.env`** from `server/.env.example` and fill in `MONGODB_URI`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; adjust `CLIENT_URL`, `PORT`, `GOOGLE_CALLBACK_URL` if not using the defaults. Never commit it (it is git-ignored).
5. **Production later:** production values for `CLIENT_URL` and `GOOGLE_CALLBACK_URL`, an additional authorized redirect URI in Google Cloud, HTTPS, and a resolution of the cross-site cookie question in section 3.
6. **Frontend later:** the Axios client must send credentials (`withCredentials: true`) and navigate the browser (not XHR) to `/api/auth/google` to sign in.
7. **Extraction (built; what you still need to do):** Docker Desktop is installed and was verified on 2026-12-15 (Docker 29.10.2, Compose v5.8.1); Redis runs from the committed `docker-compose.yml` (`docker compose up -d redis`; `docs/DECISIONS.md` J8). **Rotate the Gemini key** (still an open risk; **on 2026-12-15 the user decided to leave it as it is**): it was pasted into the tracked `server/.env.example` and shown in the chat on 2026-12-15 (it never reached a commit and the file was restored to a placeholder, but it appeared in the conversation). Keep it only in the git-ignored `server/.env`, together with `GEMINI_MODEL_PRIMARY` and `GEMINI_MODEL_FALLBACK`; check model availability and quotas in your own Google AI Studio project. Chromium for Playwright is installed with `npx playwright install chromium` (it is stored in your user profile, not in the project). Run the worker next to the API with `npm run dev:worker`. A production host for the worker must be able to run Chromium and reach Redis and MongoDB.

## 6. Resolved during development (for context)

- Stale Vitest cache after renaming `Server/` to `server/` caused all tests to fail until `server/node_modules/.vite` was deleted. Resolved; may recur if the folder is renamed again.
- `typescript-eslint` was incompatible with TypeScript 7.0.2; resolved by pinning TypeScript to `~6.0.3`.
