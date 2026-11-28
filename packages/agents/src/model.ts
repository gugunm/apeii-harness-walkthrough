import { OpenAIClient } from '@anvia/openai'
import { loadHarness } from './config'
import { requireEnv } from './utils'

/** The harness's chat model (and its reasoning effort), shared by the agent and the intake workflow. */
export async function createModel(modelId?: string, reasoningEffort?: string) {
  const harness = await loadHarness()
  // OPENAI_DEFAULT_MODEL is the local-dev override of the committed default (harness.config.ts).
  // An empty value (as in .env.example) counts as unset.
  const id = modelId ?? (process.env.OPENAI_DEFAULT_MODEL || harness.models.default)
  const model = harness.models.available.find((m) => m.id === id)

  if (!model) throw new Error(`Unknown model ${id}`)

  const effort = reasoningEffort ?? model.defaultReasoningEffort

  if (effort && !model.reasoningEfforts.includes(effort)) {
    throw new Error(`Model ${id} does not support reasoning effort ${effort}`)
  }

  const client = new OpenAIClient({
    apiKey: requireEnv('OPENAI_API_KEY'),
    // Points @anvia/openai at an OpenAI-compatible gateway (e.g. devscale) when set.
    baseUrl: process.env.OPENAI_BASE_URL || undefined,
  })

  return {
    harness,
    effort,
    completion: client.completionModel({ modelId: model.id, api: model.api ?? 'responses' }),
  }
}
