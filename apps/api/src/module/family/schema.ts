import { z } from 'zod'

export const createFamilySchema = z.object({
  name: z.string().min(1).max(60),
})

export const addMemberSchema = z
  .object({
    displayName: z.string().min(1).max(60),
    role: z.enum(['parent', 'member']),
    email: z.email().optional(),
    // Only needed to create a new account; an existing user keeps their own.
    password: z.string().min(8).optional(),
  })
  .refine((value) => !value.password || value.email !== undefined, {
    message: 'a password requires an email',
  })

export const memberIdParamSchema = z.object({
  id: z.uuid(),
})

export type AddMemberInput = z.infer<typeof addMemberSchema>
