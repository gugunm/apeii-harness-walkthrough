import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { EvalOutcome, type EvalCase, type EvalMetric } from '@apeii/agents'
import { createBill } from '../src/module/bill/service'
import { addNote } from '../src/module/knowledge/service'
import { createTask } from '../src/module/task/service'
import type { EvalFamily } from './family'
import { agentRun, type AgentRunOutput } from './agent-run'

// Tool routing (PRD 06): one chat message per agent tool; the run must call that tool with the
// expected arguments. The tools really run, against the suite's own eval family.

/** A string in `contains` matches when the argument includes any of them (case-insensitive). */
type ArgMatcher = string | number | boolean | { contains: string[] }
export type RoutingCase = {
  id: string
  message: string
  tool: string
  args: Record<string, ArgMatcher>
}

export async function routingCases(): Promise<EvalCase<RoutingCase, RoutingCase>[]> {
  const cases = JSON.parse(
    await readFile(path.join(import.meta.dirname, 'cases/tool-routing.json'), 'utf8'),
  ) as RoutingCase[]

  return cases.map((c) => ({ id: c.id, input: c, expected: c }))
}

/** Records some cases need to exist first; `$seed.<name>` in a case refers to their ids. */
export async function seedRouting(family: EvalFamily): Promise<Record<string, string>> {
  const task = await createTask(family.familyId, family.memberId, {
    title: 'Buang sampah',
    assignee: 'Dika',
    dueDate: '2026-12-31',
    repeat: 'none',
    visibility: 'shared',
  })

  if (!task.ok) throw new Error(`Could not seed the task: ${task.reason}`)

  const bill = await createBill(family.familyId, family.memberId, {
    name: 'Listrik',
    amount: 450000,
    repeat: 'monthly',
    dueDay: 20,
    visibility: 'shared',
  })

  await addNote(family.familyId, family.memberId, {
    text: 'Password Wi-Fi rumah adalah melati2026',
    visibility: 'shared',
  })

  return { task: task.task.id, bill: bill.id }
}

export function routingTarget(family: EvalFamily) {
  return (input: RoutingCase): Promise<AgentRunOutput> => agentRun(family, input.message)
}

function argMatches(actual: unknown, expected: ArgMatcher, seeds: Record<string, string>) {
  if (typeof expected === 'object') {
    const text = String(actual ?? '').toLowerCase()

    return expected.contains.some((part) => text.includes(part.toLowerCase()))
  }

  if (typeof expected === 'string' && expected.startsWith('$seed.')) {
    return actual === seeds[expected.slice('$seed.'.length)]
  }

  if (typeof expected === 'number') return Number(actual) === expected

  return String(actual ?? '').toLowerCase() === String(expected).toLowerCase()
}

/** Pass when any call to the expected tool carries every expected argument. */
export function routingMetric(
  seeds: Record<string, string>,
): EvalMetric<RoutingCase, AgentRunOutput, boolean, RoutingCase, 'tool-call'> {
  return {
    name: 'tool-call',
    dataType: 'BOOLEAN',
    evaluate: ({ case: testCase, output }) => {
      const { tool, args } = testCase.input
      const calls = output.calls.filter((call) => call.name === tool)
      const ok = calls.some((call) =>
        Object.entries(args).every(([key, expected]) =>
          argMatches(call.input[key], expected, seeds),
        ),
      )
      const made = output.calls.map(({ name, input }) => ({ name, input }))
      const comment = ok
        ? `calls: ${JSON.stringify(made)}`
        : `calls: ${JSON.stringify(made)}; reply: ${output.text.slice(0, 200)}`

      return ok ? EvalOutcome.pass(true, { comment }) : EvalOutcome.fail(false, { comment })
    },
  }
}
