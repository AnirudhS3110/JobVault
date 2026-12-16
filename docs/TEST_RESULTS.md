# JobVault — Test Results

Results of executing `docs/TEST_PLAN.md`. One section per phase, written as each phase finishes.
Result codes: **PASS** (observed running), **FAIL** (with evidence), **BLOCKED** (needs something outside the tester's control), **SKIPPED** (with reason).
No secret values appear in this file; environment variables are reported as set or empty only.

---

## Phase 0 — Preflight   (2026-12-16, commit `e604890`, run by Code0 on the user's Windows 11 machine)

Working tree when run: `client/vite.config.ts` modified and `docs/TEST_PLAN.md` untracked, both before this session. No application source was touched by this phase.

| ID | Result | Evidence | Notes |
|---|---|---|---|
| 0.1 | PASS | `docker compose ps`: `jobvault-redis  redis:7-alpine  Up 7 hours (healthy)  127.0.0.1:6379->6379/tcp` | |
| 0.2 | PASS | `docker exec jobvault-redis redis-cli ping` printed `PONG` | |
| 0.3 | PASS | All eight required names are SET in `server/.env`: `MONGODB_URI`, `REDIS_URL`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL_PRIMARY`, `GEMINI_MODEL_FALLBACK`. Boolean shape checks: `SESSION_SECRET` length >= 32 true; `GEMINI_API_KEY` does not look like a placeholder true; `MONGODB_URI` starts with `mongodb://` or `mongodb+srv://` true. Also SET: `CLIENT_URL`, `GOOGLE_CALLBACK_URL`, `NODE_ENV`, `PORT` | "SET" means non-empty. It does not prove the values work: Google, Atlas and Gemini credentials are only tested by the phases that use them. No value was printed |
| 0.4 | PASS | `GET http://localhost:5000/api/health` returned HTTP 200, `{"success":true,"data":{"status":"ok","uptime":26126.7,...}}` | Uptime about 7.3 h, so the API was already running (`tsx watch src/server.ts`, listener on port 5000). `/api/health` does not check MongoDB (KNOWN_ISSUES §4), so this does not prove the database is reachable |
| 0.5 | PASS | `GET http://localhost:5173/` returned HTTP 200. Headless Chromium (Playwright from `server/`) loaded it, was redirected to `/login`, title `Sign in – JobVault`, `vite-error-overlay` elements: 0, no page errors | The only console message was one `401` for `GET /api/auth/me`, which is the documented signed-out answer (KNOWN_ISSUES §4, "Every signed-out visit logs one expected 401"). Dev server runs as `vite --force` |
| 0.6 | BLOCKED | Not observable: the worker terminal is not visible to Code0, so the log lines `Connected to MongoDB` and `Extraction worker started` were **not seen**. Indirect evidence only: process chain `npm run dev:worker` -> `tsx watch src/workers/extraction.worker.ts` -> `node ... extraction.worker.ts` (pid 33624), and Redis lists one BullMQ client named `bull:ZXh0cmFjdGlvbg==` (base64 of `extraction`) | The worker is running and holds a Redis connection. To turn this into a PASS, paste the two log lines from the worker terminal (or restart the worker and I will read them). I have not marked it PASS because I did not see the lines |

Bugs found: none.

Not verified:
- 0.6 log lines (see above).
- That the API's MongoDB connection (Atlas or other) is healthy: `/api/health` does not test it. Later phases that call real endpoints will show it.
- That `GEMINI_API_KEY`, the Google client and the Mongo URI are valid: only their presence was checked.

Observations that matter for later phases (not defects):
- The API and the worker both run under `tsx watch`. Adding or editing files under `server/src` that they import restarts them. Test files are not imported by either process, so Phases 1 to 4 should not disturb them. Phase 6 needs them stopped and will say so first.
- Both processes use the real `server/.env`, so a real MongoDB is attached to the running API. Phases 1 to 4 use the in-memory MongoDB and fake Google strategy and do not touch it. Phase 5B and Phase 6 will.
- Only one BullMQ worker is connected, which matters for Phase 6.7 and for the warning in KNOWN_ISSUES that any live worker takes jobs from the integration tests that use the real `extraction` queue (Phase 1.6).

### Code0 usage log entry (Phase 0)

```
### Activity — Preflight of the local stack
- Task given to Code0: Check that Redis, the API, the client, the worker and the environment variables are ready before testing, without printing secrets.
- What Code0 produced / found: Redis healthy and answering PONG; API health 200; client 200 with no Vite error overlay in a real headless browser; eight required environment variables set (names only). The worker's two start-up log lines could not be observed from outside the terminal, so that row is BLOCKED rather than PASS. Noted that the API and worker run under tsx watch, and that /api/health does not test MongoDB.
- What I should verify independently: look at the worker terminal and confirm the two log lines; open http://localhost:5173/ myself; confirm the Redis container in Docker Desktop; confirm that no value from server/.env appears in this file or in the chat transcript.
- Outcome: 5 of 6 preflight checks PASS, 1 BLOCKED pending the worker log lines.
```
