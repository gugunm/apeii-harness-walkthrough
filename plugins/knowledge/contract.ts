import type { AddNoteInput, SearchKnowledgeInput } from './schema'

/** What the host app must provide for the knowledge tools. The tools never touch data themselves. */
export type KnowledgeService = {
  addNote(
    familyId: string,
    memberId: string,
    input: AddNoteInput,
  ): Promise<{ ok: true; note: unknown } | ({ ok: false } & Record<string, unknown>)>
  /** The family's most relevant saved text, best first; empty when nothing fits. */
  searchKnowledge(familyId: string, memberId: string, input: SearchKnowledgeInput): Promise<unknown>
}
