import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { installBrowserStubs, resetBrowserStubs } from '@/test/browser-stubs'
import { server } from '@/test/msw-server'

installBrowserStubs()

// 'error' makes any request without a handler fail the test instead of reaching a real network.
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetBrowserStubs()
})

afterAll(() => {
  server.close()
})
