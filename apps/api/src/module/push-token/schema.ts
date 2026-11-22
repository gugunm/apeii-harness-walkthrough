import { z } from 'zod'

export const registerTokenSchema = z.object({
  token: z.string().min(1).max(4096),
  platform: z.enum(['android', 'ios']),
})

export const removeTokenSchema = z.object({
  token: z.string().min(1).max(4096),
})
