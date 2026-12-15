import { setupServer } from 'msw/node'

// Handlers are added per test with server.use(...); responses are copied from docs/API.md.
export const server = setupServer()
