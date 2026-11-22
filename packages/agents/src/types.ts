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

/** Who the agent is chatting with. M3+ tool factories receive this so every tool is family-scoped. */
export type AgentCaller = {
  familyId: string
  /** The family member chatting (family_members.id); plugins scope their data with it. */
  memberId: string
  userId: string
  displayName: string
  /** 'parent' or 'member', from family_members. */
  role: string
  familyName: string
}

export type RunAgentOptions = {
  prompt: AgentPrompt
  tools?: AnyTool[]
  /** Extra tools added to the default and plugin tools. */
  callerTools?: AnyTool[]
  /** What the host provides to plugins that build tools per caller, keyed by plugin name. */
  services?: Record<string, unknown>
  memory?: AgentMemoryOptions
  session?: MemoryScope
  instructions?: string
  /** The family member chatting; injected into the run context and available to caller-scoped tools. */
  caller?: AgentCaller
  /** Model id from harness.config.ts (defaults to `models.default`). */
  model?: string
  reasoningEffort?: string
  maxTurns?: number
  observability?: AgentOptions['observability']
}
