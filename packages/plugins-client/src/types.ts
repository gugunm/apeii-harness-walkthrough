import type { AnyTool } from '@anvia/core'
import type { z } from 'zod'
import type { manifestSchema } from './index'

export type PluginManifest = z.infer<typeof manifestSchema>
export type Plugin = { manifest: PluginManifest; tools: AnyTool[] }
