
# JobVault — System Architecture

## 1. Architecture Overview

JobVault uses a feature-oriented architecture with layered responsibilities inside each backend module.

The system contains:
- React frontend.
- Express REST API.
- MongoDB database.
- Redis and BullMQ queue.
- Separate Node.js extraction worker.
- Playwright and Chromium.
- Optional Gemini API integration.

## 2. Backend Architecture

The Express API handles:
- Authentication.
- User profile.
- Job CRUD operations.
- Job discovery and search.
- Bookmarks and application tracking.
- Dashboard statistics (`modules/dashboard`, built: counts derived from the caller's own Application and Job records on each request, no stored aggregates).
- Extraction task creation and status retrieval.

The extraction worker handles:
- Receiving extraction jobs from BullMQ.
- Opening publicly accessible pages with Playwright.
- Extracting metadata and page content.
- Structuring information.
- Optional Gemini-assisted extraction.
- Persisting extraction results and task status.

The worker must not run inside the API request handler.

## 3. Request Flow

Routes
  -> Middleware
  -> Controller
  -> Service
  -> Repository (where useful)
  -> Mongoose Model
  -> MongoDB

Responsibilities:

### Routes
Define HTTP endpoints and attach middleware.

### Middleware
Authentication, authorization, validation and request-level concerns.

### Controllers
Handle HTTP requests and responses. Keep controllers thin.

### Services
Contain business logic and coordinate operations.

### Repositories
Encapsulate reusable database queries where meaningful.

### Models
Define Mongoose schemas and persistence structure.

### Validators
Define request and input validation using Zod.

## 4. Suggested Backend Structure

server/
  src/
    config/
    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.validation.ts
        user.model.ts
      jobs/
        jobs.routes.ts
        jobs.controller.ts
        jobs.service.ts
        jobs.validation.ts
        job.model.ts
      applications/
      extraction/
      dashboard/
    middlewares/
    utils/
    types/
    workers/
      extraction.worker.ts
    app.ts
    server.ts

The worker is a separate process entry point within the server package initially. It can be deployed independently while sharing the same codebase.

## 5. Extraction Architecture

1. Client submits a job URL.
2. API validates the URL.
3. API creates an ExtractionTask record.
4. API adds a task to BullMQ.
5. API immediately returns the task ID.
6. Worker processes the task.
7. Worker updates the extraction result and task status.
8. Client polls the extraction status endpoint.
9. Client reviews and edits extracted information.
10. Client confirms the job and selects visibility.
11. API creates the Job record.

Do not create a published Job automatically when extraction finishes.

### Where URL and domain restrictions apply

Restrictions are enforced in layers; a failure at any layer ends the task and the user is pointed to manual entry.

1. **API:** URL syntax (http/https, ports 80 and 443, no credentials), literal private or loopback addresses and the **domain denylist**. A restricted domain such as LinkedIn is answered `422 SITE_RESTRICTED` and no task is created or queued.
2. **Worker, stage `URL_VALIDATED`:** the same checks again, DNS resolution (every address must be public) and the **robots.txt** check for the page's origin. Anything that cannot be established reliably fails closed as `SITE_RESTRICTED`.
3. **Worker, stage `OPENING_PAGE`:** Chromium reaches the network only through a local pinning proxy that resolves each host, validates the address and connects to that exact address. Every request is also checked in Playwright routing: denylist, scheme, redirect count, and robots.txt for main-frame navigations. A redirect to a restricted or non-public destination is blocked and the final URL is validated again.
   *As built:* Playwright does not run request handlers for the redirect legs of a navigation, so the page fetcher follows main-frame redirects itself (automatic redirects off) and authorizes every hop before it is requested; the browser is then sent to the last validated URL (`docs/DECISIONS.md` J10). Subresources and iframes are checked against the URL guard only, and images, media and fonts are never loaded.
4. **After navigation:** login walls, CAPTCHAs and HTTP 401/403/429/999 fail the task as `ACCESS_RESTRICTED`. Nothing is bypassed.

Manual job creation (`POST /api/jobs`) does not go through any of this, so it keeps working for every URL.

### Extraction Stages

- QUEUED
- URL_VALIDATED
- OPENING_PAGE
- EXTRACTING_METADATA
- NORMALIZING
- COMPLETED
- FAILED

Do not display fabricated percentage progress.

## 6. AI-Assisted Extraction

Use a hybrid extraction strategy:

1. Playwright retrieves publicly accessible page content.
2. Parse metadata, JSON-LD and relevant DOM content.
3. Optionally send suitable content to Gemini for structured extraction.
4. Validate the output using Zod.
5. Return extracted data for user verification.

AI extraction is optional. Missing information must remain null.

Never bypass access controls, authentication barriers, CAPTCHAs or website restrictions.

## 7. Frontend Architecture

Use feature-oriented organization.

client/src/
  app/
  features/
    auth/
    dashboard/
    jobs/
    applications/
    extraction/
    profile/
  components/
    ui/
    shared/
  layouts/
  services/
  hooks/
  lib/
  types/

Use:
- TanStack Query for server state.
- React Context for authentication state.
- React Hook Form and Zod for forms.
- Axios through a centralized API client.
- Local React state for local UI interactions.

**Status as of 2026-12-16 (Stages 1, 2 and 3 implemented, see `docs/DECISIONS.md` sections M, N and O; committed as `1252081` and `242b86a`; Stage 4, the dashboard, is committed as `b783cd7`, section P: `features/dashboard/` exists and `/` is the dashboard; Stage 5, Explore Jobs, is committed as `6bb4831`, section Q: `features/jobs/` and `features/applications/` exist, with the routes `/explore` and `/jobs/:id`).** Foundation exists in `client/`: `app/` (providers, routes, theme provider, a dev-only gallery page), `layouts/` (`AppShell`, `PublicLayout`, `SiteLayout`, sidebar, top bar, user menu, `nav-items.ts`), `hooks/` (`use-media-query`), `types/` (application status, visibility, pagination), `lib/` (env, query client, theme, `describe-error`, `cn`), `services/` (API client, `ApiError`), `components/ui/` (shadcn: button, sheet, dropdown-menu, avatar, skeleton, alert-dialog, badge), `components/shared/` (`PageHeader`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `ConfirmDialog`, `StatusBadge`, `VisibilityBadge`, `Pagination`, `ExternalLink`, `CreatorBadge`, toast host) and `test/`. Routing: `ProtectedRoute` then `AppShell` for signed-in pages, `PublicOnlyRoute` then `PublicLayout` for `/login`, and `SiteLayout` for the not-found page; a new page adds a route inside the shell branch and one line to `layouts/nav-items.ts`. The feature folders above are created only when a stage adds files to them (no empty placeholder folders, as in `docs/DECISIONS.md` B9). Changes from the original list, decided in Stage 1: `dashboard` and `extraction` features were added (the API has both); `utils/` was dropped (shadcn's helper lives in `lib/utils.ts`); `features/profile` has almost nothing to call (only `GET /api/auth/me` exists); and "React Context for authentication state" is a context (`AuthProvider`, `useAuth`) that reads the session from TanStack Query (`GET /api/auth/me`, key `['auth','me']`) instead of duplicating server state (built in Stage 2, `src/features/auth/`). A 401 `UNAUTHORIZED` from any query or mutation ends the session through the query client's `onUnauthorized` hook (`docs/DECISIONS.md` N1). Responses whose wrong shape would crash a render are checked with Zod through `services/parse-response.ts` (dashboard, jobs, applications). Saving a job is optimistic across every cached copy of the job and invalidates `['jobs']`, `['applications']` and `['dashboard']` (`docs/DECISIONS.md` Q4). Imports are extensionless and use the `@/` alias for `src/`; files are kebab-case. **Stage 6 (tracker, committed after Stage 5; `docs/DECISIONS.md` section R):** `features/applications/` now holds the tracker (`/tracker`): one infinite query per status lane (`['applications','list',status]`, 100 per request), an opened record in a side sheet addressed by `?application=<id>` (`['applications','detail',id]`), optimistic moves that are undone for that card alone (`useMoveApplication`), notes and applied date in a React Hook Form + Zod form, drag and drop with `@dnd-kit/core` plus a status menu on every card, and `invalidateTracker` (reloads `['jobs']`, `['applications']`, `['dashboard']` once no other tracker change is in flight). `components/ui/` gained `input`, `textarea`, `label`; `components/shared/lane-styles.ts` is the lane look shared with the dashboard. **Stages 7, 8 and 9a (`docs/DECISIONS.md` sections S, T and U):** `features/contributions/` (My contributions and the edit page), `features/extraction/` (the Add job page: link extraction by polling, and manual entry) and `features/jobs/job-form*` (the shared job form) exist. **Stage 9a added `features/profile/` (a read-only `/profile` page from the user menu; it reads the session query, so it makes no request of its own) and three things that act on every page and live in `layouts/root-layout.tsx`: each route's `handle: { title }` sets the document title (`app/use-document-title.ts`), focus moves to the page heading when the path changes (`app/use-focus-on-navigation.ts`), and an `ErrorBoundary` (`components/shared/error-boundary.tsx`) catches a render crash: one at the root (full-page screen) and one around the shell's `Outlet` (the sidebar stays). The session response is now validated with Zod (`features/auth/auth-schemas.ts`). `components/shared/user-avatar.tsx` is the picture rule (https only, no referrer, initials otherwise). `test/axe.ts` runs `axe-core` on rendered pages in tests.**

**Stage 9b (implemented and verified in a scratch copy, not committed; `docs/DECISIONS.md` section V) changed how pages are loaded and not what they are.** Every page route in `app/routes.tsx` is lazy: `lazy: loadPage(() => import('@/features/...'), 'XxxPage')` (`app/load-page.tsx`), with its `handle: { title }` kept in the route table so titles do not wait for a chunk; the 404 page stays eager and the root route has a `HydrateFallback` (the session splash). A chunk that cannot be fetched does not reach an error boundary: `loadPage` logs it and renders `LoadFailedPage` (a `CrashScreen` with a Reload button) inside the shell. `vite.config.ts` puts react, react-dom and react-router in a `framework` chunk; no chunk is over 500 kB. A page that a person opens for the first time after a deploy is the one case that fetches a file that may no longer exist. Tests load every lazy chunk once per file (`test/render.tsx`). In `features/applications/`, `use-landed.ts` holds the id of the card whose move the server has just saved (it wears a ring for about 2 s; `index.css` draws it and fades it, and under reduced motion it does not fade, it just disappears when the timer ends), and a card's menu hands its own button up so the Remove question can return focus to it.

## 8. Communication

- Frontend communicates with backend through REST APIs.
- API communicates with the worker through BullMQ and Redis.
- Worker persists results in MongoDB.
- Frontend polls extraction status in V1.
- WebSockets are not required for V1.

### API / worker boundary

- The API and the worker communicate **only through BullMQ and Redis**. The queue payload is the task id and nothing else (no URL, no user data, no secrets). The worker never calls the API and the API never calls the worker.
- The worker may access MongoDB for **ExtractionTask lifecycle data only** (status, stage, final URL, extracted data, error code and message). It never writes `userId`, `jobId` or `expiresAt`.
- The worker **never creates, reads or modifies Job or Application records.** A Job is created only by the existing Jobs service when the authenticated user confirms an extraction result and supplies the visibility explicitly.
- `expiresAt` is enforced by the application on every read and on confirmation. MongoDB's TTL index only cleans up and runs asynchronously.

## 9. Security

- Validate all incoming input.
- Enforce resource ownership.
- Protect private jobs.
- Secure authentication cookies.
- Restrict CORS to trusted origins.
- Prevent SSRF in URL extraction.
- Block private and loopback IP destinations.
- Revalidate redirect destinations.
- Set browser navigation and execution timeouts.
- Limit extraction concurrency and resource usage.
- Keep credentials out of logs and queue payloads.
- Do not extract from restricted websites: reject LinkedIn and other denylisted domains, honour robots.txt, and fail closed when permission cannot be established (see "Where URL and domain restrictions apply" in section 5).
- Connect to validated IP addresses only (a pinning proxy), so DNS rebinding cannot redirect a checked host name to an internal address.
- Never bypass authentication, CAPTCHAs, access controls or rate limits.

## 10. Backend as built (verified against the source on 2026-12-15)

The architecture above is implemented as follows. Status and verification: `docs/PROJECT_STATUS.md`; decisions: `docs/DECISIONS.md`; the backend is frozen while the frontend is built.

**Processes.** Two Node processes share one codebase and one MongoDB database: the **API** (`server/src/server.ts`, Express 5) and the **extraction worker** (`server/src/workers/extraction.worker.ts`, started with `npm run dev:worker` / `npm run start:worker`). They communicate **only through BullMQ and Redis**; the queue payload is `{ taskId }` and nothing else. The worker never calls the API and the API never calls the worker. The API runs without Redis (only the extraction endpoints then answer `503 EXTRACTION_UNAVAILABLE`); the worker requires `REDIS_URL` and `MONGODB_URI` and reads none of the Google or session variables.

**API.** `createApp()` mounts, in this order, helmet, CORS (only `CLIENT_URL`, credentials on), request logging, a 1 MB JSON parser, the MongoDB-backed session (`jobvault.sid`), Passport, then `/api/health`, `/api/auth`, `/api/jobs`, `/api/applications`, `/api/dashboard`, `/api/extractions`, the 404 handler and the central error handler. Each feature module has routes, a thin controller, a service and Zod validation; there is no repository layer. Every route requires a session and acts on the signed-in user, except `GET /api/health`, the two Google sign-in endpoints and `POST /api/auth/logout` (public and idempotent).

**Extraction as built.** (1) The API validates the URL and the restricted-domain list, creates an `ExtractionTask` and enqueues its id; it answers at once and the frontend polls. (2) The worker claims the task, re-validates, checks `robots.txt`, opens the page in Playwright Chromium through a per-task guarded proxy that resolves each host, validates every address and connects only to the validated address, follows main-frame redirects itself with every hop authorized first, reads JSON-LD, metadata and visible text, optionally asks Gemini to fill gaps, validates the draft with Zod and stores it on the task. (3) The user reviews the draft and calls `POST /api/extractions/:id/confirm`, which **creates the Job through the existing Jobs service** (`createJob`), idempotently, with the visibility the user chose. A Job is never created by the worker. The worker may write only `ExtractionTask` lifecycle fields; ESLint forbids it from importing the Jobs and Applications modules.

**Queue and Redis.** Queue `extraction`; two attempts with exponential backoff for transient faults only; worker concurrency 2 by default with a limit of 10 starts per minute; Redis for development from `docker-compose.yml` (`redis:7-alpine`, append-only file, `noeviction`, 256 MB, bound to `127.0.0.1`). Details: `docs/PROJECT_STATUS.md` §3.5.

**Gemini.** Optional and used only inside the worker: a configurable primary and fallback model (ids come from `GEMINI_MODEL_PRIMARY` and `GEMINI_MODEL_FALLBACK`, never from code), bounded calls, the model may only fill gaps with values that occur in the page text, and it never writes the description. The key exists only in the worker's environment. Details: `docs/DECISIONS.md` J7 and J10.

**Dashboard.** `modules/dashboard`: one aggregation on the caller's applications and one count on the caller's jobs per request; no stored aggregates.

**Not built:** deployment configuration, rate limiting, metrics, CI. **Never run:** Atlas, real Google sign-in, a deployed host (`docs/KNOWN_ISSUES.md`).
