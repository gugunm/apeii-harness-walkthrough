import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { AnyTool } from '@apeii/agents'
import * as knowledgePlugin from '@apeii/plugin-knowledge'
import * as taskPlugin from '@apeii/plugin-task'
import { Hono } from 'hono'
import * as knowledgeService from '../knowledge/service'
import { useToken } from '../mcp-token/service'
import * as taskService from '../task/service'

/** The family's MCP server (S-50): the agent's own plugin tools, exposed under the PRD names. */
function createServer(caller: { familyId: string; memberId: string }): McpServer {
  const server = new McpServer({ name: 'kinora', version: '1.0.0' })
  const tools: Record<string, AnyTool | undefined> = Object.fromEntries(
    [
      ...taskPlugin.createTools(caller, taskService),
      ...knowledgePlugin.createTools(caller, knowledgeService),
    ].map((tool) => [tool.name, tool]),
  )

  const expose = [
    { name: 'list_tasks', from: 'list_tasks', inputSchema: taskPlugin.listTasksSchema },
    {
      name: 'search_family_knowledge',
      from: 'search_knowledge',
      inputSchema: knowledgePlugin.searchKnowledgeSchema,
    },
  ]

  for (const { name, from, inputSchema } of expose) {
    const tool = tools[from]

    if (!tool) throw new Error(`plugin tool ${from} is missing`)

    server.registerTool(
      name,
      { description: (tool.definition('') as { description: string }).description, inputSchema },
      async (args: unknown) => {
        const result = await tool.call(args)

        return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] }
      },
    )
  }

  return server
}

export const mcpRouter = new Hono()

// Stateless Streamable HTTP: a new server per request, JSON responses, no session.
mcpRouter.all('/mcp', async (c) => {
  const bearer = c.req.header('authorization')?.match(/^Bearer (\S+)$/)?.[1]
  const token = bearer ? await useToken(bearer) : null

  if (!token) return c.json({ error: 'unauthorized' }, 401)

  // ponytail: the token id matches no member, so the services' visibility filter keeps only
  // `shared` rows (data-model: an MCP call sees shared data only). add_task (M10.3) needs a real member.
  const server = createServer({ familyId: token.familyId, memberId: token.id })
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })

  await server.connect(transport)

  return transport.handleRequest(c.req.raw)
})
