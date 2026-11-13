import type {
  AgentMemoryOptions,
  AgentOptions,
  AgentPrompt,
  AnyTool,
  MemoryScope,
} from '@anvia/core'
import type { z } from 'zod'
import type { configSchema, modelSchema } from './config'

export type HarnessConfig = z.input<typeof configSchema>
export type ModelConfig = z.output<typeof modelSchema>

export type RunAgentOptions = {
  prompt: AgentPrompt
  tools?: AnyTool[]
  memory?: AgentMemoryOptions
  session?: MemoryScope
  instructions?: string
  /** Model id from harness.config.ts (defaults to `models.default`). */
  model?: string
  reasoningEffort?: string
  maxTurns?: number
  observability?: AgentOptions['observability']
}
