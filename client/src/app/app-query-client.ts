import type { QueryClient } from '@tanstack/react-query'
import { endSession } from '@/features/auth/session'
import { createQueryClient } from '@/lib/query-client'

/** The application's query client: a 401 from any call ends the session (docs/DECISIONS.md N1, N8). */
export function createAppQueryClient(): QueryClient {
  return createQueryClient({ onUnauthorized: endSession })
}
