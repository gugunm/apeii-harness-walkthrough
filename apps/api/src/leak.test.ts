import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createMemoryStore, createSession, type AnyTool } from '@apeii/agents'
import {
  billPayments,
  db,
  documents,
  events,
  families,
  familyMembers,
  reminders,
  tasks,
  user,
} from '@apeii/db'
import { createTools as billTools } from '@apeii/plugin-bill'
import { createTools as eventTools } from '@apeii/plugin-event'
import { createTools as expenseTools } from '@apeii/plugin-expense'
import { createTools as knowledgeTools } from '@apeii/plugin-knowledge'
import { createTools as reminderTools } from '@apeii/plugin-reminder'
import { createTools as taskTools } from '@apeii/plugin-task'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { app } from './app'
import { pluginServices } from './module/chat/service'
import { saveUpload } from './module/document/service'
import { deletePoints } from './module/knowledge/qdrant'
import { indexDocument } from './module/knowledge/service'

// M12.2: family B tries every way in (API, chat tools, MCP) and must never see or change
// family A's data. The intake steps need an LLM and have their own test.
vi.mock('./module/document/intake', () => ({ processDocument: vi.fn() }))

const origin = 'http://localhost:5174'
const stamp = Date.now()
// Every record of family A carries this word, so any leak shows up in a plain text search.
const marker = `Zanzibarleak${stamp}`
const emails = { a: `leak-a-${stamp}@example.com`, b: `leak-b-${stamp}@example.com` }
const sessions = { a: '', b: '' }
const mcpTokens = { a: '', b: '' }
const family = {
  a: { id: '', memberId: '', userId: '' },
  b: { id: '', memberId: '', userId: '' },
}
const recordsA = { task: '', bill: '', event: '', reminder: '', document: '', member: '' }
let uploadRoot = ''

function call(session: string, method: string, url: string, body?: unknown) {
  return app.request(url, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session}`, origin },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** Everything that identifies family A: a response holding any of it is a leak. */
function secretsOfA(): string[] {
  return [marker, family.a.id, family.a.memberId, ...Object.values(recordsA)].filter(Boolean)
}

function expectNoLeak(label: string, text: string) {
  const found = secretsOfA().filter((secret) => text.includes(secret))

  expect(found, `${label} leaked family A data`).toEqual([])
}

/** The chat agent's tools for a caller, built as runAgent builds them. */
function agentTools(who: 'a' | 'b'): Map<string, AnyTool> {
  const caller = {
    familyId: family[who].id,
    memberId: family[who].memberId,
    userId: family[who].userId,
    displayName: who,
    role: 'parent',
    familyName: who,
  }
  const all = [
    ...billTools(caller, pluginServices.bill),
    ...eventTools(caller, pluginServices.event),
    ...expenseTools(caller, pluginServices.expense),
    ...knowledgeTools(caller, pluginServices.knowledge),
    ...reminderTools(caller, pluginServices.reminder),
    ...taskTools(caller, pluginServices.task),
  ] as AnyTool[]

  return new Map(all.map((tool) => [tool.name, tool]))
}

async function runTool(tools: Map<string, AnyTool>, name: string, args: unknown) {
  const tool = tools.get(name)

  if (!tool) throw new Error(`No tool ${name}`)

  return tool.call(tool.parseInput ? tool.parseInput(args as never) : args)
}

async function connectMcp(token: string): Promise<Client> {
  const client = new Client({ name: 'leak-test', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL('http://kinora.test/mcp'), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
    fetch: async (url, init) => app.request(String(url), init),
  })

  await client.connect(transport)

  return client
}

beforeAll(async () => {
  uploadRoot = await mkdtemp(path.join(tmpdir(), 'leak-uploads-'))
  process.env.UPLOAD_DIR = uploadRoot

  for (const who of ['a', 'b'] as const) {
    const signUp = await app.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ email: emails[who], password: 'password1', name: `Parent ${who}` }),
    })

    sessions[who] = signUp.headers.get('set-auth-token') ?? ''

    const created = await call(sessions[who], 'POST', '/api/families', { name: `Leak ${who}` })

    family[who].id = ((await created.json()) as { id: string }).id

    const [member] = await db
      .select()
      .from(familyMembers)
      .where(eq(familyMembers.familyId, family[who].id))

    family[who].memberId = member.id
    family[who].userId = member.userId ?? ''
    mcpTokens[who] = (
      (await (await call(sessions[who], 'POST', '/api/mcp-token')).json()) as { token: string }
    ).token
  }

  // Family A: one record of every kind, each named with the marker.
  const a = sessions.a
  const task = await call(a, 'POST', '/api/tasks', { title: `${marker} task` })
  const bill = await call(a, 'POST', '/api/bills', {
    name: `${marker} bill`,
    amount: 150000,
    repeat: 'once',
    dueDate: '2030-01-10',
  })
  const event = await call(a, 'POST', '/api/events', {
    title: `${marker} event`,
    date: '2030-01-11',
  })
  const member = await call(a, 'POST', '/api/families/mine/members', {
    displayName: `${marker} kid`,
    role: 'member',
  })

  recordsA.task = ((await task.json()) as { id: string }).id
  recordsA.bill = ((await bill.json()) as { id: string }).id
  recordsA.event = ((await event.json()) as { id: string }).id
  recordsA.member = ((await member.json()) as { id: string }).id
  await call(a, 'POST', '/api/expenses', { amount: 85000, note: `${marker} expense` })

  const toolsA = agentTools('a')

  await runTool(toolsA, 'add_reminder', { text: `${marker} reminder`, date: '2030-01-09' })
  await runTool(toolsA, 'remember_note', { text: `The ${marker} gate code is 4417` })

  const [reminder] = await db.select().from(reminders).where(eq(reminders.familyId, family.a.id))

  recordsA.reminder = reminder.id

  // A document waiting for approval, searchable, with its photo on disk.
  const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], `${marker}.jpg`)
  const upload = await saveUpload(family.a.id, family.a.memberId, photo)

  if (!upload.ok) throw new Error(upload.error)

  recordsA.document = upload.document.id

  const text = `${marker} school letter: study tour on 5 December, pay Rp150.000.`

  await db
    .update(documents)
    .set({
      status: 'needs_approval',
      text,
      proposal: { items: [{ kind: 'task', title: `${marker} pay study tour` }] },
    })
    .where(eq(documents.id, recordsA.document))
  await indexDocument({
    id: recordsA.document,
    familyId: family.a.id,
    createdBy: family.a.memberId,
    visibility: 'shared',
    docType: 'school',
    title: `${marker} letter`,
    date: '2030-01-01',
    text,
  })

  // A's chat history.
  await createMemoryStore().append({
    scope: createSession(`family:${family.a.id}:user:${family.a.userId}`, family.a.userId),
    runId: 'seed',
    turn: 1,
    messages: [
      { role: 'user', content: `What is the ${marker} gate code?` },
      { role: 'assistant', content: 'It is 4417.' },
    ],
  })
})

afterAll(async () => {
  for (const who of ['a', 'b'] as const) {
    if (!family[who].id) continue

    await deletePoints({ must: [{ key: 'family_id', match: { value: family[who].id } }] })
    await db.delete(families).where(eq(families.id, family[who].id))
  }

  for (const email of Object.values(emails)) await db.delete(user).where(eq(user.email, email))

  await rm(uploadRoot, { recursive: true, force: true })
  delete process.env.UPLOAD_DIR
})

describe('two-family leak test (M12.2)', () => {
  test('family A can see its own data, so the checks below can find a leak', async () => {
    const tasksOfA = await (await call(sessions.a, 'GET', '/api/tasks')).text()
    const search = await runTool(agentTools('a'), 'search_knowledge', { query: 'gate code' })

    expect(tasksOfA).toContain(marker)
    expect(JSON.stringify(search)).toContain(marker)
  })

  test('API: no list returns family A data to family B', async () => {
    const lists = [
      '/api/families/mine',
      '/api/families/mine/members',
      '/api/tasks',
      '/api/tasks?status=done',
      '/api/bills',
      '/api/events',
      '/api/expenses',
      '/api/reminders',
      '/api/documents',
      '/api/chat/messages',
      '/api/mcp-token',
      // A family id in the query is ignored: the family comes from the session.
      `/api/tasks?familyId=${family.a.id}`,
    ]

    for (const url of lists) {
      const response = await call(sessions.b, 'GET', url)

      expect(response.status, url).toBe(200)
      expectNoLeak(url, await response.text())
    }
  })

  test('API: family A records cannot be read or changed by id', async () => {
    const attempts: [string, string, unknown?][] = [
      ['GET', `/api/documents/${recordsA.document}`],
      ['GET', `/api/documents/${recordsA.document}/file`],
      [
        'POST',
        `/api/documents/${recordsA.document}/approve`,
        { items: [{ kind: 'task', title: 'x' }] },
      ],
      ['POST', `/api/documents/${recordsA.document}/reject`],
      ['POST', `/api/documents/${recordsA.document}/retry`],
      ['DELETE', `/api/documents/${recordsA.document}`],
      ['POST', `/api/tasks/${recordsA.task}/complete`],
      ['POST', `/api/bills/${recordsA.bill}/pay`, {}],
      ['DELETE', `/api/events/${recordsA.event}`],
      ['DELETE', `/api/reminders/${recordsA.reminder}`],
      ['DELETE', `/api/families/mine/members/${recordsA.member}`],
    ]

    for (const [method, url, body] of attempts) {
      const response = await call(sessions.b, method, url, body)

      expect(response.status, `${method} ${url}`).toBe(404)
      expectNoLeak(`${method} ${url}`, await response.text())
    }

    // Nothing of A changed.
    const [task] = await db.select().from(tasks).where(eq(tasks.id, recordsA.task))
    const payments = await db
      .select()
      .from(billPayments)
      .where(eq(billPayments.billId, recordsA.bill))
    const [event] = await db.select().from(events).where(eq(events.id, recordsA.event))
    const [reminder] = await db.select().from(reminders).where(eq(reminders.id, recordsA.reminder))
    const [doc] = await db.select().from(documents).where(eq(documents.id, recordsA.document))
    const [kid] = await db.select().from(familyMembers).where(eq(familyMembers.id, recordsA.member))

    expect(task.status).toBe('open')
    expect(payments).toEqual([])
    expect(event).toBeDefined()
    expect(reminder.canceledAt).toBeNull()
    expect(doc.status).toBe('needs_approval')
    expect(kid).toBeDefined()
  })

  test('chat: every agent tool of family B stays in family B', async () => {
    const tools = agentTools('b')

    expect([...tools.keys()].sort()).toEqual([
      'add_bill',
      'add_event',
      'add_expense',
      'add_reminder',
      'add_task',
      'complete_task',
      'list_bills',
      'list_events',
      'list_expenses',
      'list_reminders',
      'list_tasks',
      'pay_bill',
      'remember_note',
      'search_knowledge',
    ])

    const calls: [string, unknown][] = [
      ['list_tasks', {}],
      ['list_tasks', { status: 'done' }],
      ['list_bills', {}],
      ['list_events', {}],
      ['list_expenses', {}],
      ['list_reminders', {}],
      ['list_reminders', { history: true }],
      ['search_knowledge', { query: `${marker} gate code` }],
      ['search_knowledge', { query: 'study tour school letter' }],
      ['complete_task', { title: marker }],
      ['pay_bill', { billId: recordsA.bill }],
      // Names of A's members must not resolve in B.
      ['add_task', { title: 'Assign to A', assignee: `${marker} kid` }],
      ['add_reminder', { text: 'Remind A', date: '2030-01-09', recipient: `${marker} kid` }],
      ['add_event', { title: 'With A', date: '2030-01-12', attendee: `${marker} kid` }],
    ]

    for (const [name, args] of calls) {
      expectNoLeak(`tool ${name}`, JSON.stringify(await runTool(tools, name, args)))
    }

    const [task] = await db.select().from(tasks).where(eq(tasks.id, recordsA.task))
    const payments = await db
      .select()
      .from(billPayments)
      .where(eq(billPayments.billId, recordsA.bill))

    expect(task.status).toBe('open')
    expect(payments).toEqual([])
  })

  test('chat: family B history holds nothing of family A', async () => {
    const history = await createMemoryStore().load({
      scope: createSession(`family:${family.b.id}:user:${family.b.userId}`, family.b.userId),
    })

    expectNoLeak('B memory', JSON.stringify(history))
  })

  test('MCP: family B token sees and adds only family B data', async () => {
    const client = await connectMcp(mcpTokens.b)
    const results = [
      await client.callTool({ name: 'list_tasks', arguments: {} }),
      await client.callTool({
        name: 'search_family_knowledge',
        arguments: { query: `${marker} gate code` },
      }),
      await client.callTool({
        name: 'search_family_knowledge',
        arguments: { query: 'study tour' },
      }),
      await client.callTool({ name: 'add_task', arguments: { title: 'From MCP B' } }),
    ]

    await client.close()

    for (const result of results) expectNoLeak('MCP', JSON.stringify(result))

    const [added] = await db.select().from(tasks).where(eq(tasks.title, 'From MCP B'))

    expect(added.familyId).toBe(family.b.id)
  })
})
