# JobVault — Frontend Roadmap

Written 2026-12-15 at the backend freeze (HEAD `3f7e90e`). **Status 2026-12-16: Stage 1 (foundation) is done and committed (`84f2378`, `a00629b`; choices in `docs/DECISIONS.md` section M; the "current state" in section 1 below describes the template as it was before Stage 1). Stages 2 (authentication) and 3 (shell and design system) are implemented, verified against mocks and a throwaway stub only, and committed together as `1252081` and `242b86a` (choices in sections N and O); the real Google sign-in is still pending the user's go-ahead. Stage 4 (dashboard) is implemented and uncommitted (section P; its browser check was not run). Stages 5-10 are still proposals.** The user approves and executes one stage at a time. Items marked **(proposal)** are not decisions until the user approves them; record each approved choice in `docs/DECISIONS.md` (sections M, N, O and P exist; the next stage starts section Q).

**Status 2026-12-16 (later): Stages 1 to 7 are implemented; each stage's own "Status" line below is the current one and supersedes the older wording in this paragraph. Stage 6 (tracker) is section R and Stage 7 (My contributions) is section S of `docs/DECISIONS.md`. Stage 8 (Add job and extraction) is implemented and committed (section T); Stage 9 is being built in a separate chat (section U); Stage 10 is still a proposal.**

Sources of truth: `CLAUDE.md` (stack and rules), `docs/PRD.md` (scope), `docs/API.md` (the backend contract, treated as **frozen**: `docs/DECISIONS.md` L1), `docs/ARCHITECTURE.md` §7 (frontend structure), `docs/KNOWN_ISSUES.md` (what is unverified), `docs/PROJECT_STATUS.md` (what is built).

## 1. Current frontend state (verified 2026-12-15)

`client/` is the unmodified Vite template, tracked in Git (`client/package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `src/{main.tsx,App.tsx,App.css,index.css,assets/}`, `public/`). `src/App.tsx` is the counter demo. `npm run lint` and `npm run build` (`tsc -b && vite build`) both pass on it; that is the only thing that was run. Node v26.15.0, npm 11.21.3.

**Installed:** `react` / `react-dom` ^19.3, `react-router-dom` ^7.18, `axios` ^1.22, `react-hook-form` ^7.93, `@hookform/resolvers` ^7.0, `zod` ^4.6, `lucide-react` ^1.92, `tailwindcss` ^4.3 and `@tailwindcss/vite` ^4.3. Dev: `vite` ^8.4, `@vitejs/plugin-react` ^6.3, `typescript` ~6.0.3, `eslint` ^10 with `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, and three `@vitejs/devtools*` packages that the template's `vite.config.ts` uses.

**Missing or not wired:**

| Need (from `CLAUDE.md` / architecture) | State |
|---|---|
| TanStack Query | not installed |
| shadcn/ui | not set up: no `components.json`, none of its helper packages (`clsx`, `class-variance-authority`, `tailwind-merge`, Radix, an animation package) |
| Tailwind CSS | **installed but not wired**: `vite.config.ts` only has the React plugin; `src/index.css` is the template's hand-written CSS with no `@import "tailwindcss"` |
| Path alias (`@/...`, needed by shadcn) | none in `tsconfig.app.json` or `vite.config.ts` |
| Environment configuration | none: no `.env.example`, no `VITE_*` variables, no API client |
| Router, auth state, query client, layouts, feature folders | none |
| Test runner | none (no Vitest, Testing Library or mock server) |
| Typecheck script | none (`build` runs `tsc -b`) |
| Stricter lint rules like the server's | the client uses plain `tseslint.configs.recommended`, not the server's type-aware set with `no-explicit-any`, floating-promise and consistent-type-import rules |

**Constraints already set by the template's `tsconfig.app.json`** (keep unless the user decides otherwise): `erasableSyntaxOnly` (no TypeScript `enum`s or parameter properties: use string unions and `as const` objects), `verbatimModuleSyntax` (write `import type`), `noUnusedLocals`/`noUnusedParameters`, `allowImportingTsExtensions` (the template imports `./App.tsx` with its extension; pick one convention in Stage 1 and enforce it), `target` ES2023, `moduleResolution: bundler`.

**Conflicts between documentation and code, and how the roadmap resolves them**

| Conflict | Resolution proposed |
|---|---|
| `docs/ARCHITECTURE.md` §7 lists features `auth`, `jobs`, `applications`, `profile` only; the API also has a dashboard and extraction | add `features/dashboard` and `features/extraction` (updated in `docs/ARCHITECTURE.md` after Stage 1 is approved) |
| `profile` has no backend support beyond `GET /api/auth/me` (no editing endpoint exists) | the profile page is read-only (Stage 9); do not invent editing |
| "React Context for authentication state" and "TanStack Query for server state" | an `AuthProvider` context that exposes the user from a TanStack Query on `GET /api/auth/me`, so the session is not duplicated in two places |
| The backend's CORS allows only `CLIENT_URL` (default `http://localhost:5173`) | keep Vite on port 5173; with a dev proxy the browser makes same-origin requests and CORS never applies |
| Template title and README (`client`, "React + TypeScript + Vite") | replaced in Stage 1 (title) and Stage 9 (README) |

## 2. What the backend gives the frontend (contract summary; `docs/API.md` is authoritative)

All responses use the envelope `{ success, data }` / `{ success: false, error: { code, message, details? } }`; branch on `error.code`, never on `message`.

| Area | Endpoints |
|---|---|
| Auth | `GET /api/auth/google` (full-page navigation, not XHR), `GET /api/auth/me` (401 = signed out), `POST /api/auth/logout`; failed sign-in returns the browser to `CLIENT_URL/login?error=auth_failed` |
| Jobs | `POST /api/jobs` (visibility defaults to PRIVATE), `GET /api/jobs` (Explore: `q`, `page`, `limit` 1-50), `GET /api/jobs/mine` (adds `visibility`), `GET /api/jobs/:id`, `PATCH /api/jobs/:id`, `DELETE /api/jobs/:id?reason=FAKE_OR_MISLEADING\|REMOVED_BY_CREATOR`. Job objects carry `isOwner`, `createdBy {name, profilePicture}` and `application {id, status} \| null` |
| Applications | `POST /api/applications {jobId}` (201 new, 200 existing), `GET /api/applications` (`status`, `page`, `limit` 1-100, default 50, sorted by last status change), `GET/PATCH/DELETE /api/applications/:id`. Each carries `availability` (`AVAILABLE`, `HIDDEN_BY_POSTER`, `REMOVED` with a reason) and `job` (null unless available) |
| Dashboard | `GET /api/dashboard` -> `counts {saved, applications, interviews, jobsContributed}` and `applicationsByStatus` (seven statuses). **No recent-activity feed exists** |
| Extraction | `POST /api/extractions {url}` (202 new, 200 existing, 400, 400 `URL_NOT_ALLOWED`, 422 `SITE_RESTRICTED` with `details.manualEntry`, 429, 503), `GET /api/extractions/:id` (poll; statuses and stages, no percentage), `POST /api/extractions/:id/confirm` (`title`, `company`, `visibility` required; 201 or 200; 409s) |

Rules the frontend must respect: send credentials (`withCredentials: true`); render every job and extracted string as **plain text** (it comes from arbitrary web pages and other users) and open external links with `rel="noopener noreferrer"`; never send a user id; a 404 on a job or application can mean "hidden or not yours"; restricted sites (LinkedIn) are never extracted, so the manual form must always be reachable (`docs/PRD.md` §3.2).

## 3. Cross-cutting conventions (apply from Stage 1)

- **Structure** (`docs/ARCHITECTURE.md` §7 plus the two additions): `src/app` (providers, router), `src/features/{auth,dashboard,jobs,applications,extraction,profile}` (each with `api`, `components`, `hooks`, `schemas`, `pages` as needed), `src/components/{ui,shared}`, `src/layouts`, `src/services` (API client), `src/hooks`, `src/lib`, `src/types`.
- **API client:** one Axios instance (base URL from `VITE_API_BASE_URL`, `withCredentials: true`), unwrap the envelope, convert failures to one `ApiError { status, code, message, details }`; a 401 from any call except `GET /api/auth/me` clears the session query and sends the user to `/login`.
- **Query keys and invalidation (proposal).** Keys: `['auth','me']`, `['dashboard']`, `['jobs','explore',params]`, `['jobs','mine',params]`, `['jobs','detail',id]`, `['applications','list',params]`, `['applications','detail',id]`, `['extractions',id]`. Because job objects embed the caller's own `application` summary and applications embed job availability, mutations invalidate across features:

  | Mutation | Invalidate |
  |---|---|
  | create/update/delete an application | `applications`, `dashboard`, `jobs` (the `application` badge) |
  | create/update/delete a job | `jobs`, `dashboard`, `applications` (availability changes for people tracking it) |
  | confirm an extraction | `jobs`, `dashboard`, `['extractions', id]` |
  | logout | clear the whole query cache |

- **Forms:** React Hook Form + Zod (v4 resolver). Mirror the server's limits in one constants file (title and company 1-200, description 20000, location/experience/salary 200, employment type and internship duration 100, up to 30 skills of 1-50, URLs at most 2048 characters with http/https only, notes 5000, `YYYY-MM-DD` dates). The server stays the authority; map `VALIDATION_ERROR.details[].path` back onto form fields.
- **Accessibility:** semantic landmarks, visible focus, keyboard-operable everything (drag-and-drop always has a non-drag alternative), labels and error text tied to inputs, `prefers-reduced-motion` respected.
- **Quality gates for every stage:** `npm run typecheck` (script added in Stage 1), `npm run lint`, `npm run build`, `npm test`; strict TypeScript, no `any`; a short report listing changed files, decisions, what was verified and what was not, then a pause for approval. Conventional commits, only when the user asks (`feat:`, `test:`, `docs:`, `chore:`), never pushed by the assistant.
- **Testing stack (proposal, Stage 1):** Vitest + React Testing Library + `@testing-library/user-event` + jsdom, and MSW to mock the API with responses copied from `docs/API.md`. Real-backend checks are separate and are reported separately.
- **Backend availability for real runs.** Running the real API needs a working `MONGODB_URI`, `SESSION_SECRET` and Google OAuth credentials in `server/.env`, plus Redis, the worker and Chromium for extraction. Whether `server/.env` already has working values is unknown to the assistant (it never reads that file). Until the user confirms a working backend, stages are verified against MSW mocks and the real run is a **separate, explicitly reported** step. This is the likeliest "genuine frontend integration blocker" under the freeze (`docs/DECISIONS.md` L1): if it blocks, say so and ask.
- **Cookie and origin strategy (proposal, decide at Stage 1, finalize at Stage 10).** In development, a Vite proxy forwards `/api` to `http://localhost:5000` so the browser sees one origin (no CORS, no cookie questions). For production, the unresolved `SameSite=Lax` cross-site question (`docs/KNOWN_ISSUES.md` §3) has three options; the proxy option fits this design: the host serving the frontend rewrites `/api/*` to the backend and `GOOGLE_CALLBACK_URL` is set to the frontend origin's `/api/auth/google/callback`, which is expected to be configuration only (the redirect URI must also be registered in Google Cloud) but **has not been tried**, so it is unverified until Stage 10. Choosing it is a Stage 10 decision.

## 4. Stages

Order and dependencies: 1 -> 2 -> 3 -> {4, 5, 6, 7} -> 8 -> 9 -> 10. Stages 4 to 7 each depend only on 1 to 3 and could be reordered; the order below puts shared pieces first (the Explore card is reused by the tracker, the job form is built in stage 7 and reused in stage 8).

### Stage 1 — Frontend foundation
**Features.** Wire Tailwind 4 (plugin in `vite.config.ts`, `@import "tailwindcss"` in the CSS), the `@/` alias (Vite and `tsconfig`), shadcn/ui initialisation for Tailwind 4 and React 19, TanStack Query provider, the Axios client and `ApiError`, environment config (`VITE_API_BASE_URL`, committed `client/.env.example`, a typed `env` module validated with Zod like the server's), a router with a root layout and a not-found route, the folder structure above, scripts (`typecheck`, `test`), the test stack and MSW, stricter ESLint aligned with the server (type-aware, no `any`, consistent type imports), removal of the demo (`App.css`, template assets, counter), a real page title. Choose the import-extension convention.
**APIs consumed.** None yet (the client is exercised against MSW only). Optionally `GET /api/health` as a connectivity check.
**Components/pages.** `app/providers`, `app/router`, `services/api-client`, `lib/env`, `components/ui/*` (only what shadcn generates for later stages, added when needed), `layouts/RootLayout` (empty shell), a not-found page.
**Dependencies to approve.** `@tanstack/react-query` (+ devtools, dev only); shadcn runtime helpers (`clsx`, `class-variance-authority`, `tailwind-merge`, an animation package, Radix packages as the CLI adds them, `sonner` for toasts); dev: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `msw`. Exact versions are chosen and checked at install time against React 19 and Vite 8; nothing is assumed to be compatible until it is installed and built.
**Tests/verification.** Unit tests for `ApiError` mapping and envelope unwrapping, the env module and the query client defaults, with MSW; `typecheck`, `lint`, `build`, `test` all pass; the dev server renders a styled page (Tailwind actually applied) at `http://localhost:5173`; the dev proxy reaches `GET /api/health` **only if the backend is running** (reported separately).
**Depends on.** Nothing.
**Complete when.** The app builds and renders an empty shell with Tailwind and one shadcn component working, every quality gate is green, no template demo code remains, the structure and conventions above exist and are documented, and the user approves the report.

### Stage 2 — Authentication
**Features.** Sign in with Google (browser navigation to `GET /api/auth/google`), session persistence (the cookie, read through `GET /api/auth/me`), protected and public-only routes, logout, loading and error states, the `auth_failed` message, redirect to the intended page after sign-in is **not** possible server-side (`docs/DECISIONS.md` D7: the backend always redirects to `CLIENT_URL`), so the app lands on its home route.
**APIs consumed.** `GET /api/auth/google`, `GET /api/auth/me`, `POST /api/auth/logout`.
**Components/pages.** `AuthProvider` and `useAuth`, `LoginPage` (error banner from `?error=auth_failed`), `ProtectedRoute`, `PublicOnlyRoute`, a session-loading splash, a logout button.
**Dependencies.** None beyond Stage 1.
**Tests/verification.** MSW tests: 401 on `/me` redirects to `/login`; a valid session renders the protected route; `?error=auth_failed` shows an error; logout calls the endpoint, clears the query cache and returns to `/login`; a 401 from any other call signs the user out. **The real Google round trip cannot be claimed verified** until the user's Google Cloud client, redirect URI and a reachable MongoDB are configured (`docs/KNOWN_ISSUES.md` §1.1, §5); if they are, run it once by hand and report it separately.
**Depends on.** Stage 1.
**Complete when.** The behaviours above are tested against mocks, the session survives a page reload in the mocked flow, and the report states plainly whether a real sign-in was or was not performed.
**Status 2026-12-16: implemented and committed (`1252081`, `242b86a`, together with Stage 3)** (`docs/DECISIONS.md` N1-N10; verification in `docs/PROJECT_STATUS.md` §13). Mock tests (96 in the client suite), 7 mutation checks and a real-browser run against a throwaway stub passed. **No real sign-in was performed.** Design as built: the 401 handler is a `QueryCache`/`MutationCache` `onError` in `createQueryClient({ onUnauthorized })`, not an Axios interceptor, so every API call must go through `useQuery`/`useMutation`; a failed session check (network, 5xx) shows an error screen with a retry and is never treated as signed out. Stage 3 inherits: the temporary home page (name, email, "Sign out") to be replaced by the shell and user menu, and `LogoutButton`, `useAuth()` and `useAuthenticatedUser()` for the user menu.

### Stage 3 — Application shell and design system
**Features.** Authenticated layout with sidebar and top bar, responsive behaviour (sidebar becomes a drawer on small screens), user menu with logout, shared building blocks used by every later page, visual identity (design direction chosen with the user before building; the `frontend-design` skill applies here), light/dark decision.
**APIs consumed.** `GET /api/auth/me` (user in the header).
**Components/pages.** `AppShell`, `Sidebar`, `Topbar`, `UserMenu`, `PageHeader`, `EmptyState`, `ErrorState` (renders an `ApiError`, with retry), `LoadingSkeleton`, `ConfirmDialog`, `StatusBadge` (seven statuses), `VisibilityBadge`, `Pagination`, toasts. Navigation lists **only routes that exist**; each later stage adds its own item, so there are no dead links or placeholder pages.
**Dependencies.** shadcn components as they are generated (button, dropdown, sheet, skeleton, dialog, badge, etc.).
**Tests/verification.** Component tests for the shell (navigation, mobile drawer, logout), `ErrorState` (shows the server message and retry), `ConfirmDialog` (focus trap, Escape); a manual responsive check at three widths, reported with screenshots or a written description; basic keyboard walkthrough.
**Depends on.** Stages 1 and 2.
**Complete when.** The shell works at mobile, tablet and desktop widths, shared components exist with tests, and the user has approved the visual direction.
**Status 2026-12-16: implemented and committed (`1252081`, `242b86a`)** (`docs/DECISIONS.md` O1-O18; verification in `docs/PROJECT_STATUS.md` §13). The user chose the **Archive** direction, light + dark following the system, a dev-only gallery and a temporary "Home". Built as planned with these differences from the list above: no `Topbar` on desktop (top bar below 1024 px only); a custom shell on `sheet` instead of the shadcn `sidebar`; `alert-dialog` instead of `dialog`; `LogoutButton` replaced by `useLogout` and the user menu. 164 client tests (19 files), 7 of 8 mutation checks caught (the 8th is an equivalent change), 36 of 36 real-browser checks (three widths, light and dark, keyboard walkthrough, reduced motion) against a throwaway API stub. **Not verified:** real sign-in and backend, screen readers, other browsers, real devices. Stage 4 inherits: the nav list (`src/layouts/nav-items.ts`: add one line per page; rename "Home" to "Dashboard"), the layout routes in `routes.tsx` (new pages go inside the `AppShell` branch), `PageHeader`, `StatusBadge`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `Pagination`, `ConfirmDialog`, toasts, and the `/dev/components` gallery to extend when a block is added.

### Stage 4 — Dashboard
**Features.** Four statistic cards (saved, applications, interviews, jobs contributed) and the status breakdown, with loading, error and all-zero states; short help text with the exact definitions (interviews means "currently in Interview"; applications means "everything except Saved"; hidden or removed jobs still count). **Recent activity:** the dashboard API has none; do not invent it. **(Proposal, ask the user):** an optional "Recently updated" list built from `GET /api/applications?limit=5`, which is already sorted by last status change, using the hidden/removed placeholders from Stage 6; otherwise omit it.
**APIs consumed.** `GET /api/dashboard` (and optionally `GET /api/applications?limit=5`).
**Components/pages.** `features/dashboard`: `DashboardPage`, `StatCard`, `StatusBreakdown` (accessible bar or segmented list with text labels, not colour alone), the query hook.
**Dependencies.** None new (a charting library is not needed for seven counts; adding one needs approval).
**Tests/verification.** MSW tests for zero, normal and error responses; the breakdown always shows all seven statuses; counts equal the mocked payload; later stages' mutation tests assert that `['dashboard']` is invalidated.
**Depends on.** Stages 1 to 3 (and Stage 6 only for the optional recent list).
**Complete when.** The page renders from a real or mocked response in every state, definitions are visible, and the user decides about the recent list.
**Status 2026-12-16: implemented and committed (`b783cd7`)** (`docs/DECISIONS.md` P1-P9; verification in `docs/PROJECT_STATUS.md` §13). The user chose to **omit the recent list** and to draw the breakdown as **board lanes**. 198 client tests (22 files), 12 of 12 mutation checks caught, contrast script passed, typecheck, lint and build clean, all run from a copy outside OneDrive (the OneDrive copy fails with "Failed to resolve import", P9). **The real-browser check at three widths was run later, in the Stage 5 session** (screenshots looked at; at 1280 px seven lanes fit one row and the "Assessment" tab fits; `docs/PROJECT_STATUS.md` section 13). Not verified: real backend, screen readers, other browsers. Differences from the plan above: the numbers are one ruled panel, not four cards; the response is validated with Zod (P5); `home-page.tsx` was deleted. Stage 5 did: the empty state has its "Explore jobs" link, and save and un-save invalidate `dashboardKeys.all`. Stage 6 inherits the lane look for the board.

### Stage 5 — Explore Jobs
**Features.** Public jobs feed (newest first), keyword search, pagination, job cards, job details, and the saved indicator with save/unsave. Search text and page live in the URL (`?q=&page=`); search input is debounced and limited to 100 characters; the first five whitespace-separated terms matter (backend behaviour). Details show the full description as plain text, the creator's name and picture, the closing date, and links to the source and application URLs. The Save button uses `job.application`: none -> `POST /api/applications` (optimistic, rolled back on failure); present -> a clear "Saved / in tracker" state with a link, and un-saving through `DELETE /api/applications/:id`.
**APIs consumed.** `GET /api/jobs`, `GET /api/jobs/:id`, `POST /api/applications`, `DELETE /api/applications/:id`.
**Components/pages.** `features/jobs`: `ExplorePage`, `SearchBar`, `JobCard`, `JobList`, `JobDetail` (page or side sheet), `SaveButton`, `CreatorBadge`, `ExternalLink`.
**Dependencies.** None new.
**Tests/verification.** MSW tests: search updates the URL and the request; pagination; empty and error states; save and unsave with optimistic update and rollback; 404 on a job shows a "not available" state, not a crash; text with HTML-like characters is shown literally; invalidation of `applications` and `dashboard` after save.
**Depends on.** Stages 1 to 3.
**Complete when.** A signed-in user can search, page through, open and save public jobs (against mocks, and against the real backend if available, reported separately).
**Status 2026-12-16: implemented and committed (`6bb4831`)** (`docs/DECISIONS.md` Q1-Q11; verification in `docs/PROJECT_STATUS.md` section 13). The user chose **index rows**, **its own page `/jobs/:id`** and **"ask before un-saving unless the status is Saved"**. 294 client tests (31 files), 16 of 16 mutation checks caught, typecheck, lint and build clean (run from a scratch copy outside OneDrive), 82 of 82 scripted real-browser checks against a throwaway stub at 390, 820 and 1440 px, 11 screenshots looked at. Built as planned with these differences: no "Open in tracker" link (no tracker route until Stage 6); a small `features/applications/applications-api.ts` (create and delete) was added for Stage 6 to extend; `ExternalLink` and `CreatorBadge` live in `components/shared/` and the gallery; `JobList`, `JobRow`, `JobMeta`, `SkillList`, `JobFacts` split the page. **Not verified:** the real backend and Atlas, real search results, Google profile pictures, screen readers, other browsers, real devices. Stage 6 inherits: `useSaveJob`, `applicationKeys`, the invalidation rule, and the status tab in `SaveButton`.

### Stage 6 — Bookmarks and Application Tracker
**Features.** A Kanban board with seven columns (`SAVED`, `APPLIED`, `ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`); moving a card changes its status (optimistic, rolled back on error); an accessible non-drag way to change status (a menu on each card) that also serves touch; notes (up to 5000 characters) and the applied date (`YYYY-MM-DD`, clearable; the server stamps it on the first move to `APPLIED`); removing a record with a confirmation that warns that for a hidden or private job it cannot be saved again. **Hidden and removed placeholders:** `HIDDEN_BY_POSTER` -> "Job posting hidden by the poster"; `REMOVED` -> "Removed by the poster" (for `FAKE_OR_MISLEADING`: "The poster marked this posting as fake or misleading"); `job` is `null`, so the card shows only the user's own notes, dates and status. **Data loading:** the list is paginated (default 50, max 100) and sorted by last status change, so load each column with `status=` and `limit=100` (or all pages) and group by status on the client; a column with more than 100 cards needs a "load more".
**APIs consumed.** `GET /api/applications` (with `status`, `page`, `limit`), `GET /api/applications/:id`, `PATCH /api/applications/:id`, `DELETE /api/applications/:id`.
**Components/pages.** `features/applications`: `TrackerPage`, `KanbanBoard`, `KanbanColumn`, `ApplicationCard`, `StatusMenu`, `ApplicationDetail` (notes and dates form with RHF + Zod), `UnavailableJobNotice`, `RemoveApplicationDialog`.
**Dependencies to approve.** A drag-and-drop library (proposal: `@dnd-kit/core` with keyboard sensors) or native HTML drag and drop; the choice and its accessibility trade-off are the user's.
**Tests/verification.** MSW tests: columns grouped correctly; a move sends `PATCH {status}` and rolls back on a 404/500; each availability state renders the right placeholder with no job content; notes and date validation and clearing; delete with confirmation; a keyboard-only status change works; invalidation of `dashboard` and `jobs`.
**Depends on.** Stages 1 to 3 (shares `JobCard` pieces and `StatusBadge`).
**Complete when.** Every status transition, the three availability states and the delete flow work and are tested, and the board is usable by keyboard and on a phone-width screen.
**Status 2026-12-16: implemented and committed** (`docs/DECISIONS.md` R1-R12; verification in `docs/PROJECT_STATUS.md` section 13). The user chose **`@dnd-kit/core`**, a board that **scrolls sideways**, a **side sheet addressed by `?application=<id>`** and **always asking before an un-save**. 367 client tests (38 files), 18 of 18 mutation checks caught, typecheck, lint and build clean (run from a scratch copy outside OneDrive), 43 of 43 scripted real-browser checks against a throwaway stub (including a real mouse drag, near-edge autoscroll, keyboard drag, a refused move undone, and touch emulation at 390 px). Differences from the plan: one infinite query per lane (not one list grouped on the client); the detail is a sheet, not a page; `UnavailableJobNotice` is shared by card and sheet; `RemoveApplicationDialog` is opened from the card menu and the sheet; the "Open in tracker" link, the back link that keeps the search, and the always-ask un-save changed Stage 5 files. **Not verified:** the real backend and Atlas, screen readers, real touch devices, other browsers. Stage 7 may start from here.

### Stage 7 — My Contributions
**Status 2026-12-16: implemented** (`docs/DECISIONS.md` S1-S9; verification in `docs/PROJECT_STATUS.md` section 13). The user chose index rows with a segmented All/Public/Private filter in the URL, **edit as its own page** (`/contributions/:id/edit`), a confirmation for every visibility change (different wording each way), and **one delete dialog with three choices and a live preview** of what trackers will see. The shared `JobForm`, tag input and form kit (`features/jobs/job-form*`, `components/shared/tag-input`) are ready for Stage 8. The delete reason names are `REMOVED_BY_CREATOR` and `FAKE_OR_MISLEADING` (as in `docs/API.md`).
**Features.** The creator's own non-deleted jobs (both visibilities), a visibility filter and search, editing every field through a shared `JobForm`, visibility management, and deletion with a stated reason. Changing a job from PUBLIC to PRIVATE, or deleting it, says what trackers will then see ("hidden by the poster" or "removed", with the reason). Delete options: "Posted by mistake / no longer public" is **make private** (`PATCH visibility: PRIVATE`); "Remove" -> `REMOVED_BY_CREATOR`; "Fake or misleading" -> `FAKE_OR_MISLEADING`. The user's own job stays visible to them as PRIVATE.
**APIs consumed.** `GET /api/jobs/mine`, `GET /api/jobs/:id`, `PATCH /api/jobs/:id`, `DELETE /api/jobs/:id?reason=`.
**Components/pages.** `MyContributionsPage`, `VisibilityFilter`, `JobForm` (shared with Stage 8; RHF + Zod; skills as a tag input; dates; all limits mirrored), `EditJobPage` or dialog, `VisibilityToggle`, `DeleteJobDialog` (reason selection).
**Dependencies.** None new (possibly a tag-input pattern built from existing components).
**Tests/verification.** MSW tests: list and filter; `JobForm` validation for each limit and for mapping server `VALIDATION_ERROR` details; partial `PATCH` sends only changed fields; a non-owner never sees edit controls (`isOwner`); a 403/404 on edit is handled; each delete reason sends the right query; invalidation of `jobs`, `dashboard` and `applications`.
**Depends on.** Stages 1 to 3.
**Complete when.** A creator can edit, change visibility and delete their jobs with the right wording, and the shared `JobForm` is ready for Stage 8.

### Stage 8 — Add Job and Extraction
**Status 2026-12-16: implemented and committed (`8e0b44f`)** (`docs/DECISIONS.md` T1-T10). The user chose **one main path with an always-visible "Enter it by hand" side door**, an **explicit Public/Private choice in the manual flow too**, and **no warning when leaving the review form**. The view lives in the address (`/jobs/new`, `?task=<id>`, `?mode=manual&url=`); the restricted-site sentence rides in router state. Verified on mocks, a throwaway API stub and Chromium, never against the real worker. **Open:** `JobForm` still shows the posting address as an editable field that the confirm request cannot accept (T5); it needs a small `sourceUrlLocked` option in the shared form.
**Features.** One "Add job" page offering **paste a URL** and **enter manually**. URL flow: submit, show progress by stage name (`QUEUED`, `URL_VALIDATED`, `OPENING_PAGE`, `EXTRACTING_METADATA`, `NORMALIZING`; **no percentage bar**) by polling `GET /api/extractions/:id` every 2 s with a gentle backoff, stopping at `COMPLETED` or `FAILED`; put the task id in the URL (`/jobs/new?task=`) so a refresh resumes (tasks expire after 24 h; handle the 404). **Restricted sites:** `422 SITE_RESTRICTED` (and a task failing with `SITE_RESTRICTED` or `ACCESS_RESTRICTED`) shows the server's explanation and opens the manual form with the URL prefilled. Every failure code gets a clear message and a "enter it manually" action; `429` and `503` get their own text. **Review:** the draft fills the shared `JobForm`; null fields stay empty; if `usedAi` is true, say that some fields were suggested by AI and must be checked; **the user must choose PUBLIC or PRIVATE explicitly (no preselected value)** because confirm requires it; submit calls confirm (201 or 200 on repeat) and then goes to the new job. Manual flow: the same form calling `POST /api/jobs` (the API defaults to PRIVATE; **proposal:** still require an explicit choice, for consistency; ask the user).
**APIs consumed.** `POST /api/extractions`, `GET /api/extractions/:id`, `POST /api/extractions/:id/confirm`, `POST /api/jobs`.
**Components/pages.** `features/extraction`: `AddJobPage`, `UrlForm`, `ExtractionProgress`, `ExtractionFailure`, `ReviewDraft`, `VisibilityChoice`, `useExtractionPolling`.
**Dependencies.** None new.
**Tests/verification.** MSW tests (with fake timers) for the full happy path, every error code, polling stops and cleans up on unmount, resume from `?task=`, a restricted URL never creates a task and opens the manual form with the URL prefilled, confirm without a visibility choice is blocked, double-submit of confirm is safe, extracted HTML-like text is shown literally. **Real extraction needs Redis, the worker, Chromium and (optionally) Gemini running and cannot be claimed verified from mocks**; a real run against one non-LinkedIn public page is a separate reported step (Stage 10 at the latest). LinkedIn is never used as a test target.
**Depends on.** Stages 1 to 3 and 7 (`JobForm`).
**Complete when.** URL and manual flows both create jobs against mocks, all failure paths lead to the manual form, and the report states whether the real worker was exercised.

### Stage 9 — Profile and polish
**Features.** A read-only profile page (name, email, picture, member since; the API offers nothing to edit), responsive and accessibility passes across all pages, an error boundary and a 404 page, document titles per route, motion polish that respects `prefers-reduced-motion`, route-level code splitting, a real README and favicon/title, and a decision about dark mode if not made earlier.
**APIs consumed.** `GET /api/auth/me`.
**Components/pages.** `ProfilePage`, `ErrorBoundary`, per-route titles, loading transitions.
**Dependencies to approve.** An automated accessibility checker (proposal: `vitest-axe` or `@axe-core/playwright`).
**Tests/verification.** Automated axe checks on the main pages, keyboard-only walkthrough of every flow, three-width responsive review, bundle size reported, Lighthouse or equivalent only if the user wants it; all earlier tests still pass.
**Depends on.** Stages 2 to 8.
**Complete when.** The accessibility and responsive checklists are reported honestly (including what was not checked) and no template leftovers remain.
**Status 2026-12-16: split in two. 9a is implemented and committed** (`docs/DECISIONS.md` U1-U9): read-only profile page reached from the user menu, `ErrorBoundary` with two crash screens, document titles and focus on navigation done centrally from `handle.title`, real README files, the JobVault favicon and `index.html` head, and `axe-core` (checks on the profile, dashboard, sign-in and 404 pages, the open menu and drawer, and both crash screens). **9b is not started** and waits for the user: route-level code splitting (the bundle is 887 kB), the accessibility and responsive sweep of every page, and motion polish.

### Stage 10 — End-to-end integration and final verification
**Features.** Run the frontend against the real backend and fix integration defects (frontend changes freely; **backend changes only with approval**, `docs/DECISIONS.md` L1): real Google sign-in, MongoDB Atlas, Redis plus worker plus Chromium, a real extraction of a non-LinkedIn public job page, the cross-site cookie decision and the matching `GOOGLE_CALLBACK_URL`/rewrite configuration, deployment preparation (Vercel configuration for the client, a backend and worker host, environment documentation), optional browser end-to-end tests. Also lift the freeze deliberately and run the deferred backend work: coverage tool and baseline, start-up and shutdown tests with the `server.ts` refactor, the flaky-test investigation (modes A-D, `docs/KNOWN_ISSUES.md` §2.1), re-running `npm run test:integration`.
**APIs consumed.** All.
**Dependencies to approve.** Possibly `@playwright/test` for browser end-to-end tests; hosting choices.
**Tests/verification.** A written end-to-end checklist run by hand and, if approved, automated: sign in, explore, save, move through every status, contribute, edit, hide, delete, extract, confirm, sign out; dashboard numbers equal the records; a withdrawn job shows the right placeholder to another account; production-mode cookie behaviour over HTTPS.
**Depends on.** Stages 1 to 9, plus the user's Google Cloud, Atlas and hosting setup (`docs/KNOWN_ISSUES.md` §5).
**Complete when.** Each previously unverified item in `docs/KNOWN_ISSUES.md` §1.7 is either verified and recorded as such, or remains explicitly listed as unverified.

## 5. Adjustments to the user's suggested stages

1. **Stage 1** also covers things the template lacks (Tailwind wiring, the `@/` alias, a test stack, environment config, stricter lint), because the template only installed packages.
2. **Stage 2** cannot verify real Google sign-in without the user's Google Cloud and MongoDB setup; it is tested against mocks and the real run is reported separately.
3. **Stage 4**: "recent activity" is not in the API; offered as an optional derived list, otherwise omitted.
4. **Stage 7 before 8** is kept because the shared `JobForm` is built for editing first and reused for review and manual entry.
5. **Stage 9** profile is read-only: there is no edit endpoint and the backend is frozen.
6. **Stage 10** also schedules the deferred backend work and re-runs the opt-in integration suites.

## 6. Open questions for the user (to settle at or before the stage that needs them)

1. **Stage 1:** dev proxy versus direct cross-origin calls (proposal: proxy); frontend test stack (proposal: Vitest, Testing Library, MSW); import-extension convention; stricter ESLint.
2. **Stage 1 or 2:** is the backend runnable now (working `MONGODB_URI`, Google OAuth credentials in `server/.env`)? **Answer 2026-12-16 (user, unverified):** the Google OAuth client exists (origin `http://localhost:5173`, redirect URI `http://localhost:5000/api/auth/google/callback`) and `MONGODB_URI`, the Google client id and secret and `SESSION_SECRET` are in `server/.env`. The assistant has not read the file or started the backend, so "runnable" is still unproven; Stage 2 plans for mocked verification first and a separate, explicitly approved real sign-in run (it connects to the user's Atlas database).
3. **Stage 3:** visual direction, light/dark, density. **Answered 2026-12-16:** Archive direction, light + dark following the system, compact-comfortable density (`docs/DECISIONS.md` O1, O2, O13).
4. **Stage 4:** include a derived "Recently updated" list?
5. **Stage 6:** drag-and-drop library or native drag and drop.
6. **Stage 8:** require an explicit PUBLIC/PRIVATE choice in the manual flow too?
7. **Stage 10:** which production setup (frontend host, backend and worker host, Atlas tier, domain), and the cookie strategy.
