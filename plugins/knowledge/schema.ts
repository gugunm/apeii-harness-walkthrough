import { z } from 'zod'

export const addNoteSchema = z.object({
  /** The fact to remember, in the member's own words, e.g. "the Wi-Fi password is hello123". */
  text: z.string().trim().min(1).max(1000),
  visibility: z.enum(['shared', 'private']).default('shared'),
})

export const searchKnowledgeSchema = z.object({
  /** What to look for, as a short question or key words, e.g. "Wi-Fi password". */
  query: z.string().trim().min(1).max(300),
})

export type AddNoteInput = z.infer<typeof addNoteSchema>
export type SearchKnowledgeInput = z.infer<typeof searchKnowledgeSchema>
