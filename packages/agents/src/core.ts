import { Agent, type AnyTool } from '@anvia/core'
import type { Plugin } from '@apeii/plugins-client'
import { OpenAIClient } from '@anvia/openai'
import { loadHarness } from './config'
import { tools as defaultTools } from './tools'
import type { AgentCaller, RunAgentOptions } from './types'
import { requireEnv } from './utils'

// The agent assumes WIB until the API wiring passes the family's own timezone
// (families.timezone defaults to Asia/Jakarta in @apeii/db).
const TIMEZONE = 'Asia/Jakarta'

function runContext(caller: AgentCaller | undefined, now = new Date()): string {
  const today = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now)

  const lines = [`- Today is ${today} (${TIMEZONE}, WIB, UTC+7).`]

  if (caller) {
    lines.push(
      `- You are chatting with ${caller.displayName} (${caller.role}) of the ${caller.familyName} family.`,
    )
  }

  return `## Run context

${lines.join('\n')}`
}

/** Plugin tools; a plugin's per-caller tools are built only when a caller is known. */
function pluginTools(
  plugins: Plugin[],
  caller: AgentCaller | undefined,
  services: Record<string, unknown> = {},
): AnyTool[] {
  return plugins.flatMap((p) => {
    const forCaller =
      caller && p.createTools ? p.createTools(caller, services[p.manifest.name]) : []

    return [...p.tools, ...forCaller]
  })
}

export async function runAgent({
  prompt,
  instructions,
  caller,
  model: modelId,
  reasoningEffort,
  tools,
  callerTools = [],
  services,
  memory,
  session,
  maxTurns = 75,
  observability,
}: RunAgentOptions) {
  const harness = await loadHarness()
  // OPENAI_DEFAULT_MODEL is the local-dev override of the committed default (harness.config.ts).
  const id = modelId ?? process.env.OPENAI_DEFAULT_MODEL ?? harness.models.default
  const model = harness.models.available.find((m) => m.id === id)

  if (!model) throw new Error(`Unknown model ${id}`)

  const effort = reasoningEffort ?? model.defaultReasoningEffort

  if (effort && !model.reasoningEfforts.includes(effort)) {
    throw new Error(`Model ${id} does not support reasoning effort ${effort}`)
  }

  const client = new OpenAIClient({
    apiKey: requireEnv('OPENAI_API_KEY'),
    // Points @anvia/openai at an OpenAI-compatible gateway (e.g. devscale) when set.
    baseUrl: process.env.OPENAI_BASE_URL,
  })
  const agent = new Agent({
    id: 'default',
    model: client.completionModel({ modelId: model.id, api: model.api ?? 'responses' }),
    instructions: `${instructions ?? harness.instructions}\n\n${runContext(caller)}`,
    tools: tools ?? [
      ...defaultTools,
      ...pluginTools(harness.plugins, caller, services),
      ...callerTools,
    ],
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
