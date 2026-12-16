# JobVault

JobVault is a community-powered organizer for job opportunities and a tracker for your applications.

- **Add** a job by pasting its URL (the page is read for you to review) or by typing it in.
- **Share** it with everyone (public) or keep it to yourself (private).
- **Explore** the public jobs, search them and save the ones you like.
- **Track** every saved job through Saved, Applied, Assessment, Interview, Offer, Rejected and Withdrawn, with your own notes.

Sign-in is with Google only. LinkedIn pages are never read automatically; add those jobs by hand.

## Status

The backend is built and **frozen**: no new backend work until final integration. The frontend is built stage by stage; see [docs/FRONTEND_ROADMAP.md](docs/FRONTEND_ROADMAP.md) for what exists today and [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) for how each part was verified.

What has **not** been done is as important: the app has never been run against the real Google sign-in, a real MongoDB Atlas database, or a deployed host. The backend is tested against an in-memory database and a stand-in for Google, and the frontend against mocked API responses and a throwaway stub. The full list is in [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

## Stack

| Part | Technology |
|---|---|
| Backend (`server/`) | Node.js, Express, TypeScript, MongoDB with Mongoose, Zod, Passport (Google OpenID Connect) |
| Extraction (`server/`) | A separate worker process: BullMQ and Redis, Playwright (Chromium), optional Gemini |
| Frontend (`client/`) | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Axios |
| Tests | Vitest and Supertest (backend); Vitest, Testing Library and MSW (frontend) |

## Repository

```
client/   the React app (see client/README.md)
server/   the API and the extraction worker
docs/     requirements, architecture, API, database, decisions, status
docker-compose.yml   Redis for local development
```

## Run it locally

You need Node.js and npm (developed with Node 26 and npm 11), a MongoDB database, and a Google OAuth client. Docker is needed only for Redis, which only extraction uses.

1. **Backend.** In `server/`: `npm install`, copy `.env.example` to `.env` and fill it in (database address, a long random session secret, the Google client id and secret), then `npm run dev`. It listens on port 5000. The `.env` file is git-ignored; never commit it, and never put a key in `.env.example`.
2. **Google sign-in.** In Google Cloud, create an OAuth client of type "Web application". Allow `http://localhost:5173` as an origin and `http://localhost:5000/api/auth/google/callback` as a redirect URI (it must match `GOOGLE_CALLBACK_URL` exactly).
3. **Frontend.** In `client/`: `npm install`, then `npm run dev`. It serves on port 5173 and forwards `/api` to the backend, so the browser sees one origin.
4. **Extraction (optional).** From the repository root, `docker compose up -d redis`; in `server/`, `npx playwright install chromium` once, then `npm run dev:worker`. Without Redis the rest of the API works and only extraction is unavailable. Adding `GEMINI_API_KEY` to `server/.env` turns on AI-assisted extraction; leave it empty to run without.

## Checks

| Where | Command | What it does |
|---|---|---|
| `server/` | `npm run typecheck`, `npm run lint`, `npm test` | Type check, lint, the default test suite |
| `server/` | `npm run test:integration` | Opt-in tests that need Docker Redis, Chromium and a Gemini key |
| `client/` | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` | Type check, lint, tests, production build |

## Good to know

- **Intermittent test failures.** The backend suite sometimes fails with errors that clear on a rerun and have no known cause ([docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) section 2.1).
- **OneDrive.** With the repository inside a OneDrive-synced folder, client tests and builds have failed with "Failed to resolve import" until the project was copied elsewhere. The cause is not confirmed; keeping the repository outside OneDrive is the suggested workaround.
- **Production.** The session cookie is `SameSite=Lax`, so a frontend and backend on different registrable domains will not share a session. This is an open decision for deployment (KNOWN_ISSUES section 3).

## Documentation

| File | Contents |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Product requirements and scope |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design |
| [docs/API.md](docs/API.md) | The API contract |
| [docs/DATABASE.md](docs/DATABASE.md) | Collections and relationships |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Every agreed decision and why |
| [docs/FRONTEND_ROADMAP.md](docs/FRONTEND_ROADMAP.md) | The frontend, stage by stage |
| [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) | What is built and how it was verified |
| [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | What is unverified, limited or still to do |
| [CLAUDE.md](CLAUDE.md) | Working rules for the coding assistant |
