import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { eq } from 'drizzle-orm'
import { db, families, mcpTokens, user } from '@apeii/db'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { app } from '../../app'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = { a: `mcp-a-${stamp}@example.com`, b: `mcp-b-${stamp}@example.com` }
const sessions = { a: '', b: '' }
const mcp = { a: '', b: '' }
const familyIds: string[] = []

function call(session: string, method: string, path: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session}`, origin },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** A real MCP client whose HTTP requests go straight to the Hono app. */
async function connect(token: string): Promise<Client> {
  const client = new Client({ name: 'test', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL('http://kinora.test/mcp'), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
    fetch: async (url, init) => app.request(String(url), init),
  })

  await client.connect(transport)

  return client
}

async function listTitles(client: Client): Promise<string[]> {
  const result = await client.callTool({ name: 'list_tasks', arguments: {} })
  const [content] = result.content as { type: string; text: string }[]

  return (JSON.parse(content?.text ?? '[]') as { title: string }[]).map((t) => t.title)
}

beforeAll(async () => {
  for (const key of ['a', 'b'] as const) {
    const signUp = await app.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ email: emails[key], password: 'password1', name: key }),
    })

    sessions[key] = signUp.headers.get('set-auth-token') ?? ''

    const created = await call(sessions[key], 'POST', '/api/families', { name: `MCP ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
    await call(sessions[key], 'POST', '/api/tasks', { title: `Shared ${key}` })
    await call(sessions[key], 'POST', '/api/tasks', {
      title: `Private ${key}`,
      visibility: 'private',
    })
    mcp[key] = (
      (await (await call(sessions[key], 'POST', '/api/mcp-token')).json()) as {
        token: string
      }
    ).token
  }
})

afterAll(async () => {
  for (const id of familyIds) {
    await db.delete(families).where(eq(families.id, id))
  }

  for (const email of Object.values(emails)) {
    await db.delete(user).where(eq(user.email, email))
  }
})

test('a missing, wrong or revoked token is rejected with no data', async () => {
  const init = {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  }

  const missing = await app.request('/mcp', init)
  const wrong = await app.request('/mcp', {
    ...init,
    headers: { ...init.headers, authorization: 'Bearer kinora_wrong' },
  })

  expect(missing.status).toBe(401)
  expect(wrong.status).toBe(401)
  expect(await wrong.json()).toEqual({ error: 'unauthorized' })
  await expect(connect('kinora_wrong')).rejects.toThrow()
})

test('the client lists both tools and list_tasks returns only its family shared tasks', async () => {
  const client = await connect(mcp.a)
  const { tools } = await client.listTools()

  expect(tools.map((t) => t.name).sort()).toEqual(['list_tasks', 'search_family_knowledge'])
  expect(await listTitles(client)).toEqual(['Shared a'])

  const [row] = await db
    .select()
    .from(mcpTokens)
    .where(eq(mcpTokens.familyId, familyIds[0] ?? ''))

  expect(row?.lastUsedAt).not.toBeNull()

  await client.close()

  const other = await connect(mcp.b)

  expect(await listTitles(other)).toEqual(['Shared b'])
  await other.close()
})

test('revoking stops the token at once', async () => {
  await call(sessions.b, 'DELETE', '/api/mcp-token')
  await expect(connect(mcp.b)).rejects.toThrow()
})
