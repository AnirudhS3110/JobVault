import { z } from 'zod'
import type { AuthUser } from '@/features/auth/auth-types'

/**
 * The user of `GET /api/auth/me` (docs/API.md "Authentication"), checked at run time: the user menu and the profile
 * page read these strings while rendering, so a body of the wrong shape must become an error screen, not a crash.
 * Unknown extra fields are ignored. `createdAt` is kept as text; the page shows nothing for a date it cannot read.
 */
export const authUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  profilePicture: z.string().nullable(),
  createdAt: z.string(),
}) satisfies z.ZodType<AuthUser>

export const currentUserBodySchema = z.object({ user: authUserSchema })
