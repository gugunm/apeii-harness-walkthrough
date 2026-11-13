import { Agent } from '@anvia/core'
import { OpenAIClient } from '@anvia/openai'
import { loadHarness } from './config'
import { tools as defaultTools } from './tools'
import type { RunAgentOptions } from './types'
import { requireEnv } from './utils'

export async function runAgent({
  prompt,
  instructions,
  model: modelId,
  reasoningEffort,
  tools,
  memory,
  session,
  maxTurns = 75,
  observability,
}: RunAgentOptions) {
  const harness = await loadHarness()
  const id = modelId ?? harness.models.default
  const model = harness.models.available.find((m) => m.id === id)

  if (!model) throw new Error(`Unknown model ${id}`)

  const effort = reasoningEffort ?? model.defaultReasoningEffort

  if (effort && !model.reasoningEfforts.includes(effort)) {
    throw new Error(`Model ${id} does not support reasoning effort ${effort}`)
  }

  const client = new OpenAIClient({ apiKey: requireEnv('OPENAI_API_KEY') })
  const agent = new Agent({
    id: 'default',
    model: client.completionModel({ modelId: model.id, api: 'responses' }),
    instructions: instructions ?? harness.instructions,
    tools: tools ?? [...defaultTools, ...harness.pluginTools],
    memory,
    maxTurns,
    observability,
  })
  return agent.stream({
    prompt,
    session,
    controls: effort ? { reasoningEffort: effort } : undefined,
  })
}
