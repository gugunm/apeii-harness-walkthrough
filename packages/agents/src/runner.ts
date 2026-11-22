import { lens, observability } from '@apeii/observability'
import { runAgent } from './core'
import { createMemory, createSession } from './memory'

const args = process.argv.slice(2)

// `--model <id>` and `--session <id>`; everything else is the prompt.
function parseArgs(argv: string[]) {
  const flags: Record<string, string> = {}
  const prompt: string[] = []

  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--') && i + 1 < argv.length) {
      flags[argv[i].slice(2)] = argv[i + 1]
      i++
    } else prompt.push(argv[i])
  }

  return { flags, prompt: prompt.join(' ') }
}

const { flags, prompt } = parseArgs(args)

if (!prompt) {
  console.error('usage: pnpm runner:run "<prompt>" [--model <id>] [--session <id>]')
  process.exit(1)
}

try {
  const stream = await runAgent({
    prompt,
    model: flags.model,
    memory: createMemory(),
    session: createSession(flags.session ?? 'cli'),
    observability,
  })

  for await (const chunk of stream.textStream) process.stdout.write(chunk)
  process.stdout.write('\n')

  // The memory store holds a Postgres pool open, and Lens batches spans; flush before exiting.
  await lens.flush()
  process.exit(0)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
