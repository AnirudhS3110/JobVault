import { z } from 'zod'

// The two response shapes of docs/API.md section 1.
export const successEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.unknown(),
})

export const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string().min(1),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})
