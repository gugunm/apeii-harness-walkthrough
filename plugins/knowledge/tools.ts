import { createTool, type PluginCaller } from '@apeii/plugins-client'
import type { KnowledgeService } from './contract'
import { addNoteSchema, searchKnowledgeSchema } from './schema'

/** Knowledge tools for one chat. They close over the caller's family and member, never over model input; the host provides the service. */
export function createTools({ familyId, memberId }: PluginCaller, service: KnowledgeService) {
  const rememberNote = createTool({
    name: 'remember_note',
    description:
      'Save a household fact the member wants remembered, for example "remember that the Wi-Fi password is hello123". text is the fact itself in the member\'s words and language. visibility is "shared" unless the member says it is private. After it succeeds, confirm what was saved.',
    inputSchema: addNoteSchema,
    execute: async (input) => {
      const result = await service.addNote(familyId, memberId, input)

      return result.ok ? result.note : result
    },
  })

  const searchKnowledge = createTool({
    name: 'search_knowledge',
    description:
      'Search what the family told you to remember and the documents it uploaded. Use it for every question about family information (passwords, phone numbers, house rules, school or bill details). Returns up to 5 passages, best first, each with its text, source and date; an empty list means nothing relevant was saved.',
    inputSchema: searchKnowledgeSchema,
    execute: (input) => service.searchKnowledge(familyId, memberId, input),
  })

  return [rememberNote, searchKnowledge]
}
