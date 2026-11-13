import { runAgent } from './core'

const prompt = process.argv.slice(2).join(' ')

if (!prompt) {
  console.error('usage: pnpm runner:run "<prompt>"')
  process.exit(1)
}

for await (const chunk of (await runAgent({ prompt })).textStream) process.stdout.write(chunk)
process.stdout.write('\n')
