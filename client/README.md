# JobVault client

The React app. The project overview, how to run everything and the documentation map are in the [root README](../README.md); this file covers only `client/`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 (the port is fixed: the backend redirects there after sign-in) |
| `npm run build` | Type check, then the production build into `dist/` |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | ESLint (type-aware, no `any`, no import extensions) |
| `npm test` | Vitest once; `npm run test:watch` to keep it running |
| `npm run preview` | Serve the built app (it also proxies `/api`) |

## Environment

Copy `.env.example` to `.env` (git-ignored). `VITE_API_BASE_URL` is the API address and defaults to `/api`, which the dev server forwards to `API_PROXY_TARGET` (the backend, port 5000 by default), so the browser sees one origin. Every `VITE_` variable is visible in the browser: never put a key in one.

## Structure

```
src/app/          providers, routes (each route sets its title in `handle`), theme
src/features/     auth, dashboard, jobs, applications, contributions, extraction, profile
src/components/   ui (shadcn, generated) and shared (building blocks used by several features)
src/layouts/      the signed-in shell, the public frame, the sidebar and user menu
src/services/     the API client, `ApiError`, response checking
src/lib/, hooks/, types/, test/
```

A new signed-in page adds a route inside the shell in `src/app/routes.tsx` (with a `handle: { title }`) and, if it belongs in the sidebar, one line in `src/layouts/nav-items.ts`.

## Conventions

- Imports have no `.ts` or `.tsx` extension and use the `@/` alias for `src/`; files are kebab-case.
- Every API call goes through `useQuery` or `useMutation`, so a 401 reaches the global handler that signs the user out. Responses whose wrong shape would crash a render are checked with Zod through `services/parse-response.ts`.
- Anything that came from a user or a web page is rendered as plain text.
- Words the interface shows live in `*-copy.ts` files next to the feature.
- A toast reports an action the person just took; a failed page load uses `ErrorState`.
- Light and dark themes follow the system unless the person chooses (user menu). Colours come from the tokens in `src/index.css`.

## Tests

Vitest with jsdom, Testing Library and MSW; the API is mocked with bodies copied from `docs/API.md`. `src/test/axe.ts` runs the axe accessibility checker on rendered pages. It checks structure, names, roles and ARIA, but **not** colour contrast (jsdom has no layout), which is checked by script and in a real browser.
