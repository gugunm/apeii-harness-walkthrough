import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { AnyTool } from '@apeii/agents'
import * as knowledgePlugin from '@apeii/plugin-knowledge'
import * as taskPlugin from '@apeii/plugin-task'
import { Hono } from 'hono'
import * as knowledgeService from '../knowledge/service'
import { useToken } from '../mcp-token/service'
import * as taskService from '../task/service'

type Token = { id: string; familyId: string; createdBy: string }

const byName = (tools: AnyTool[]) => new Map(tools.map((tool) => [tool.name, tool]))

/** The family's MCP server (S-50): the agent's own plugin tools, exposed under the PRD names. */
function createServer(token: Token): McpServer {
  const server = new McpServer({ name: 'kinora', version: '1.0.0' })
  // ponytail: reads run as the token id, which matches no member, so the services' visibility
  // filter keeps only `shared` rows (data-model: an MCP call sees shared data only).
  const reader = { familyId: token.familyId, memberId: token.id }
  // Writes need a real member: the parent who created the token is the requester.
  const writer = { familyId: token.familyId, memberId: token.createdBy }
  const readTools = byName([
    ...taskPlugin.createTools(reader, taskService),
    ...knowledgePlugin.createTools(reader, knowledgeService),
  ])
  const writeTools = byName(taskPlugin.createTools(writer, taskService))

  const expose = [
    { name: 'list_tasks', tool: readTools.get('list_tasks'), schema: taskPlugin.listTasksSchema },
    {
      name: 'search_family_knowledge',
      tool: readTools.get('search_knowledge'),
      schema: knowledgePlugin.searchKnowledgeSchema,
    },
    {
      name: 'add_task',
      tool: writeTools.get('add_task'),
      schema: taskPlugin.createTaskSchema,
      // Every task added over MCP is shared, so the MCP client can see it too.
      note: ' Tasks added here are always shared with the family.',
      shared: true,
    },
  ]

  for (const { name, tool, schema, note = '', shared = false } of expose) {
    if (!tool) throw new Error(`plugin tool for ${name} is missing`)

    const { description } = tool.definition('') as { description: string }

    server.registerTool(
      name,
      { description: `${description}${note}`, inputSchema: schema },
      async (args: unknown) => {
        const input = shared ? { ...(args as object), visibility: 'shared' } : args
        const result = await tool.call(input)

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

  const server = createServer(token)
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })

  await server.connect(transport)

  return transport.handleRequest(c.req.raw)
})
