import { createTool } from '@anvia/core'
import { z } from 'zod'
import { webSearch } from './service'

export const webSearchTool = createTool({
  name: 'web_search',
  description: 'Search the web for current information. Returns titles, URLs and snippets.',
  inputSchema: z.object({
    query: z.string().describe('Search query'),
    maxResults: z.number().int().min(1).max(10).optional(),
  }),
  execute: ({ query, maxResults }) => webSearch(query, maxResults),
})
