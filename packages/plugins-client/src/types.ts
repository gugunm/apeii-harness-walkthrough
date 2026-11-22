import type { AnyTool } from '@anvia/core'
import type { z } from 'zod'
import type { manifestSchema } from './index'

export type PluginManifest = z.infer<typeof manifestSchema>

/** Who is calling the tools; the host passes it per request to a plugin's `createTools`. */
export type PluginCaller = { familyId: string; memberId: string }

export type Plugin = {
  manifest: PluginManifest
  /** Tools that need no caller. */
  tools: AnyTool[]
  /**
   * Tools built per request for one family member. The host calls it with the caller and the
   * service it provides for this plugin (the plugin's own contract type); the plugin holds no logic.
   */
  createTools?: (caller: PluginCaller, service?: unknown) => AnyTool[]
}
