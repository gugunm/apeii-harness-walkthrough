import { runAgent, type Message } from '@apeii/agents'
import { observability } from '@apeii/observability'
import { pluginServices } from '../src/module/chat/service'
import type { EvalFamily } from './family'

/** A tool call and its result as JSON text (missing when the tool did not answer). */
export type ToolCall = { id: string; name: string; input: Record<string, unknown>; result?: string }
export type AgentRunOutput = {
  text: string
  calls: ToolCall[]
  trace?: { observer?: string; traceId: string }
}

/** One chat message from the eval family's parent, run like the chat route but with no memory. */
async function runOnce(family: EvalFamily, message: string): Promise<AgentRunOutput> {
  const stream = await runAgent({
    prompt: message,
    caller: family,
    services: pluginServices,
    observability,
  })
  const outcome = await stream.result
  const calls: ToolCall[] = []

  for (const m of outcome.messages as Message[]) {
    if (typeof m.content === 'string') continue

    for (const part of m.content) {
      if (part.type === 'tool-call') {
        calls.push({
          id: part.toolCallId,
          name: part.toolName,
          input: (part.input ?? {}) as Record<string, unknown>,
        })
      }

      // Call ids restart every turn ("tool_0"), so a result belongs to the latest open call.
      if (part.type === 'tool-result') {
        const call = [...calls]
          .reverse()
          .find((c) => c.id === part.toolCallId && c.result === undefined)

        if (call) call.result = JSON.stringify(part.output)
      }
    }
  }

  const trace = outcome.trace?.traceId
    ? { observer: outcome.trace.observer, traceId: outcome.trace.traceId }
    : undefined

  return { text: outcome.text, calls, trace }
}

/**
 * Runs the message, retrying up to twice when the run throws (the model gateway answers 503
 * now and then). A wrong answer is never retried: only an error is.
 */
export async function agentRun(family: EvalFamily, message: string): Promise<AgentRunOutput> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await runOnce(family, message)
    } catch (error) {
      if (attempt === 3) throw error
    }
  }
}
