import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createTool, type AnyTool } from '@anvia/core'
import { z } from 'zod'
import type { Plugin } from './types'

// Re-exported so a plugin only needs `@apeii/plugins-client`.
export { createTool, z, type AnyTool }
export type { Plugin, PluginManifest } from './types'

export const manifestSchema = z.object({
  name: z.string().min(1),
  version: z.string().default('0.0.0'),
  description: z.string().optional(),
  // Module that exports `tools: AnyTool[]`, relative to the plugin folder.
  entry: z.string().default('index.ts'),
})

export async function loadPlugins(dir: string): Promise<Plugin[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  const plugins: Plugin[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue

    const root = resolve(dir, entry.name)
    const manifest = manifestSchema.parse(
      JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8')),
    )
    const mod = await import(pathToFileURL(join(root, manifest.entry)).href)

    if (!Array.isArray(mod.tools))
      throw new Error(`Plugin ${manifest.name}: entry must export "tools"`)

    plugins.push({ manifest, tools: mod.tools })
  }
  return plugins
}
