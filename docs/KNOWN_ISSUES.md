# JobVault — Known Issues, Unverified Behavior and Pending Setup

Last updated: 2026-12-15 (after the Jobs milestone). Items are grouped by how certain we are. "Verified" means observed running; "unverified" means reasoned about or not exercised.

## 1. Unverified behavior (highest priority)

### 1.1 Real Google sign-in has never been run
- Nothing has talked to Google. The automated tests replace Google's side with a fake strategy that supplies an ID token (`server/src/modules/auth/auth.flow.test.ts`), and the real strategy is only tested for its outbound redirect and its handling of denied access or a forged `state` (`auth.routes.test.ts`).
- Unconfirmed in particular: the code-for-token exchange; that Google's real ID token contains `email`, `email_verified`, `name` and `picture` in the shape `googleClaimsSchema` (`auth.validation.ts`) expects (for example, `email_verified` must be a boolean); that `nonce` round-trips; that the registered redirect URI matches `GOOGLE_CALLBACK_URL` exactly.
- **How to verify:** complete section 5, run `npm run dev` in `server/`, open `http://localhost:5000/api/auth/google` in a browser, sign in, confirm the redirect to `CLIENT_URL`, then call `GET /api/auth/me` from the same browser (the cookie is sent automatically; for example open `http://localhost:5000/api/auth/me`). Confirm a `users` document and a `sessions` document in MongoDB, then `POST /api/auth/logout` and confirm `/me` returns 401 and the session document is gone.
- If the claims check fails on a real token, the user will be redirected to `CLIENT_URL/login?error=auth_failed` and the server logs `Google sign-in failed:` with a short message. The generic message is deliberate (it avoids logging tokens), so debugging may need temporary extra logging.

### 1.1b Jobs endpoints have only been exercised by automated tests
- The Jobs model, service and route tests (all but the 35 validation tests) use a real Mongoose connection to an in-memory MongoDB; the route tests use real sessions created through a fake Google strategy. The endpoints have not been called by hand, against Atlas, or after a real Google sign-in.
- `Job.init()` is awaited in `server.ts` before listening, but no test starts `server.ts`, so that line is unverified. On Atlas, building the two indexes at startup is only a no-op once they exist.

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

### 2.1 Unexplained intermittent "Vitest failed to find the runner" failure (recurred)
- **Symptom:** a run reports every test file as failed with `Tests  no tests` and, per file, `Error: Vitest failed to find the runner. One of the following is possible: ...` pointing at the first `beforeAll`/`describe` call (for example `src/app.test.ts:9:1`). No application error is shown. The code is not at fault: the same files pass on the next run.
- **History:** seen once earlier (all 4 files, about one second, cleared on its own; 7 later runs passed). It **recurred twice during the Jobs milestone on 2026-12-15**, both times in bursts that then cleared by themselves:
  1. Right after the new `jobs.routes.test.ts` was written: 4 consecutive runs of `npx vitest run src/modules/jobs/jobs.routes.test.ts` failed (1 file, `no tests`). The next full `npm test` passed (8 files, 129 tests), and the same single-file command then passed (23 tests).
  2. Right after `npm run typecheck`, `npm run lint` and `rm -rf dist && npm run build`: three consecutive `npm test` runs plus one `npx vitest run` failed with all 8 files `no tests`. The following runs passed, **both with and without `dist/` present**, so `dist/` is not the trigger.
- **Pattern:** failures came in bursts of 3–4 consecutive runs (duration not measured), started right after files were written or rebuilt, and ended without any change on my side. Not reproducible on demand.
- **Hypotheses (unconfirmed):** (a) the repository lives under `OneDrive\Desktop`, so OneDrive sync or Windows antivirus may briefly lock or re-stamp freshly written files while Vitest's runner loads them; (b) a stale or half-written Vitest/Vite cache under `server/node_modules/.vite` or `.vitest-cache` (a stale cache caused failures once before, see section 6); (c) four-to-eight `mongod` processes starting in parallel (this does not obviously explain the single-file case, which starts one).
- **What to do if it recurs:** rerun after a short wait; do not change code. If it keeps failing, delete `server/node_modules/.vite` and `server/node_modules/.vitest-cache`. Capture the full output (`npx vitest run > out.txt 2>&1`). Possible mitigations to try, none verified: move the repository out of OneDrive, or set `fileParallelism: false` in `server/vitest.config.ts`.
- **Impact:** a false-red test run; it could make CI flaky if CI ever checks out onto a similar setup.

### 2.2 First run downloads a large binary
- `mongodb-memory-server` downloads MongoDB 8.3.16 (about 880 MB) into `server/node_modules/.cache/mongodb-memory-server` on the first run. The cache is keyed to the working directory; running the in-memory server from a different directory starts a fresh download. A fresh checkout or CI will need network access and time (`hookTimeout` is 120 s).

### 2.3 Coverage gaps
- No coverage tooling is configured. Unit-level gaps: the error-handler branch for `entity.too.large` (413) and `ZodError` (400) is not asserted by a test; `deserializeUser` malformed-ID handling is only covered indirectly; the 409 email-conflict case is tested at service level but not through the HTTP callback.
- `auth.flow.test.ts` registers the fake strategy through global `passport.use('google', ...)`; it relies on running in its own test file (Vitest isolates modules per file). Do not add real-strategy tests to that file.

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
- **Jobs: open question for the Applications milestone.** When a creator makes a bookmarked job PRIVATE or deletes it, other users lose access to it immediately (`404`). Nothing yet defines what their tracker shows (`docs/PROJECT_STATUS.md` §13).
- **Jobs: soft-deleted jobs are kept forever.** There is no purge, restore or retention policy. They are invisible to the API but remain in MongoDB with their content.
- **Jobs: offset pagination.** `page`/`limit` can skip or repeat an item if jobs are created or deleted between page requests. The stable `createdAt`+`_id` ordering prevents reordering but not that.

## 4. Technical debt and limitations

- **Nothing after the `initial` commit has been pushed.** The `origin` remote points to the user's GitHub repository (`AnirudhS3110/JobVault`); local `main` is ahead of `origin/main` by every commit made in this project, including auth (`7685d6d`). The assistant has not pushed anything; pushing is the user's decision (see `docs/PROJECT_STATUS.md` §2).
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
- **Docs coverage:** `docs/API.md` documents health, auth and jobs; applications, extraction and dashboard contracts do not exist yet.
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
