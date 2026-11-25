import { runEvalSuite, type EvalCase, type EvalMetric, type EvalSuiteResult } from '@apeii/agents'
import { lens } from '@apeii/observability'
import {
  extractionCases,
  extractionTarget,
  fieldsMetric,
  scoreExtraction,
  type FieldScore,
} from './extraction'
import type { AgentRunOutput } from './agent-run'
import { createEvalFamily, removeEvalFamily, type EvalFamily } from './family'
import { ragCases, ragMetric, ragTarget, seedRag } from './rag'
import { routingCases, routingMetric, routingTarget, seedRouting } from './tool-routing'

// `pnpm eval` (S-71): runs the three suites, prints each case and the scores, and reports every
// case score to Lens. `pnpm eval rag` (or extraction, tool-routing) runs one suite.

type Suite = {
  name: string
  target: number
  run: (family: EvalFamily) => Promise<{ score: number; lines: string[] }>
}

type AnyResult = EvalSuiteResult<unknown, unknown, unknown>

/** Same settings for every suite: one case at a time (the gateway rate-limits), a 4-minute cap, scores and payloads sent to Lens. */
function runSuite<Input, Output, Expected>(
  name: string,
  cases: EvalCase<Input, Expected>[],
  target: (input: Input) => Promise<Output>,
  metric: EvalMetric<Input, Output, unknown, Expected>,
) {
  return runEvalSuite<Input, Output, Expected>({
    name,
    run: { datasetName: `kinora-${name}` },
    cases,
    target,
    metrics: [metric],
    concurrency: 1,
    caseTimeoutMs: 240_000,
    // The cases are made-up data, so Lens keeps each case's input, output and expected value too.
    reporters: [lens.evalReporter({ includePayloads: true })],
    onProgress: (event) => {
      if (event.type === 'case-complete') {
        process.stdout.write(`  ${name} ${event.completedCases}/${event.totalCases}\r`)
      }
    },
  })
}

/** One line per case: outcome, id and the metric's comment, score or error. */
function caseLines(
  result: AnyResult,
  detail: (score: unknown, output: unknown) => string,
): string[] {
  return result.results.map((r) => {
    const outcome = r.metrics[0]?.outcome
    let note = ''

    if (outcome?.outcome === 'invalid') note = outcome.reason
    else if (outcome) note = outcome.comment ?? detail(outcome.score, r.output)

    return `  ${r.outcome.toUpperCase().padEnd(7)} ${r.case.id}${note ? `  ${note}` : ''}`
  })
}

const suites: Suite[] = [
  {
    name: 'extraction',
    target: 0.8,
    run: async (family) => {
      const cases = await extractionCases()
      const result = await runSuite('extraction', cases, extractionTarget(family), fieldsMetric)
      let matched = 0
      let total = 0

      for (const r of result.results) {
        const outcome = r.metrics[0]?.outcome
        // A case that crashed scores every labelled field as missed.
        const score =
          outcome?.outcome === 'invalid' || !outcome?.score
            ? scoreExtraction(r.case.input, {
                status: 'failed',
                failedStep: null,
                docType: null,
                items: [],
              })
            : (outcome.score as FieldScore)

        matched += score.matched
        total += score.total
      }

      const lines = caseLines(result as AnyResult, (s) => {
        const score = s as FieldScore

        return `${score.matched}/${score.total} fields`
      })

      lines.push(`  fields matched: ${matched}/${total}`)

      return { score: matched / total, lines }
    },
  },
  {
    name: 'tool-routing',
    target: 0.85,
    run: async (family) => {
      const seeds = await seedRouting(family)
      const result = await runSuite(
        'tool-routing',
        await routingCases(),
        routingTarget(family),
        routingMetric(seeds),
      )

      return {
        score: result.cases.passed / result.cases.total,
        lines: caseLines(result as AnyResult, () => ''),
      }
    },
  },
  {
    name: 'rag',
    target: 0.75,
    run: async (family) => {
      await seedRag(family)

      const result = await runSuite('rag', await ragCases(), ragTarget(family), await ragMetric())
      // The reply is printed with the verdict so the judge can be spot-checked by hand.
      const lines = caseLines(result as AnyResult, (verdict, output) => {
        const reply = (output as AgentRunOutput | undefined)?.text.replace(/\s+/g, ' ') ?? ''

        return `${JSON.stringify(verdict)}\n          reply: ${reply.slice(0, 300)}`
      })

      return { score: result.cases.passed / result.cases.total, lines }
    },
  },
]

const only = process.argv.slice(2)
const chosen = suites.filter((s) => only.length === 0 || only.includes(s.name))
const summary: string[] = []
let failed = chosen.length === 0

for (const suite of chosen) {
  const family = await createEvalFamily(suite.name)

  try {
    const { score, lines } = await suite.run(family)
    const ok = score >= suite.target

    failed ||= !ok
    console.log(`\n${suite.name}\n${lines.join('\n')}`)
    summary.push(
      `${suite.name.padEnd(13)} ${(score * 100).toFixed(1).padStart(5)}%  target ${suite.target * 100}%  ${ok ? 'PASS' : 'BELOW TARGET'}`,
    )
  } catch (error) {
    failed = true
    summary.push(`${suite.name.padEnd(13)} error: ${(error as Error).message}`)
  } finally {
    await removeEvalFamily(family)
  }
}

console.log(`\nScores\n${summary.join('\n')}`)
await lens.flush()
console.log(lens.enabled ? 'Scores sent to Lens.' : 'Lens is not configured: scores were not sent.')
process.exit(failed ? 1 : 0)
