import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { loadPlugins } from '@apeii/plugins-client'
import { z } from 'zod'

export const modelSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  provider: z.enum(['openai']),
  // OpenAI endpoint flavor: 'responses' (OpenAI Responses API) or 'chat' (Chat Completions,
  // also used by OpenAI-compatible gateways). Defaults to 'responses' in core.ts.
  api: z.enum(['responses', 'chat']).optional(),
  contextWindow: z.number().int().positive(),
  maxInputTokens: z.number().int().positive().optional(),
  maxOutputTokens: z.number().int().positive().optional(),
  reasoningEfforts: z.array(z.string()).default([]),
  defaultReasoningEffort: z.string().optional(),
})

export const configSchema = z.object({
  // Prompt and plugins paths are relative to the repo root, like harness.config.ts.
  prompt: z.string(),
  plugins: z.string(),
  models: z.object({ default: z.string(), available: z.array(modelSchema).min(1) }),
})

// harness.config.ts is not a package, so find it from this file instead of cwd (varies per app).
const root = new URL('../../../', import.meta.url).pathname

let loaded: ReturnType<typeof load> | undefined
// Memoized: runAgent runs per request, but the prompt and plugin imports only need loading once.
export const loadHarness = () => (loaded ??= load())

async function load() {
  const config = configSchema.parse((await import(resolve(root, 'harness.config.ts'))).default)
  const { default: defaultId, available } = config.models

  if (!available.some((m) => m.id === defaultId))
    throw new Error(`Unknown default model ${defaultId}`)

  return {
    models: config.models,
    instructions: await readFile(resolve(root, config.prompt), 'utf8'),
    pluginTools: (await loadPlugins(resolve(root, config.plugins))).flatMap((p) => p.tools),
  }
}
