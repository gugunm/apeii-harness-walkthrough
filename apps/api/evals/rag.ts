import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createModel, llmJudge, type EvalCase, type EvalMetric } from '@apeii/agents'
import { db, documents } from '@apeii/db'
import { z } from 'zod'
import { addNote, indexDocument } from '../src/module/knowledge/service'
import { agentRun, type AgentRunOutput } from './agent-run'
import type { EvalFamily } from './family'

// RAG answers (PRD 06): questions over notes and documents seeded into the suite's family.
// An LLM judge grades each answer with the rubric below; `checks` keeps its per-criterion
// verdicts for spot checks by hand.

type Knowledge =
  | { type: 'note'; text: string }
  | { type: 'document'; title: string; docType: string; date: string; text: string }
/** `answer: null` means nothing saved answers it: the agent must use the not-found phrase. */
export type RagCase = { id: string; question: string; answer: string | null; source: string | null }

type RagFile = { knowledge: Knowledge[]; cases: RagCase[] }

async function ragFile(): Promise<RagFile> {
  return JSON.parse(
    await readFile(path.join(import.meta.dirname, 'cases/rag.json'), 'utf8'),
  ) as RagFile
}

export async function ragCases(): Promise<EvalCase<RagCase, RagCase>[]> {
  return (await ragFile()).cases.map((c) => ({ id: c.id, input: c, expected: c }))
}

/** Saves the notes and documents of cases/rag.json the way the app does (note tool, intake embed). */
export async function seedRag(family: EvalFamily): Promise<void> {
  for (const item of (await ragFile()).knowledge) {
    if (item.type === 'note') {
      const saved = await addNote(family.familyId, family.memberId, {
        text: item.text,
        visibility: 'shared',
      })

      if (!saved.ok) throw new Error('Could not seed a note')

      continue
    }

    const [doc] = await db
      .insert(documents)
      .values({
        familyId: family.familyId,
        docType: item.docType,
        title: item.title,
        text: item.text,
        docDate: item.date,
        status: 'saved',
        visibility: 'shared',
        createdBy: family.memberId,
      })
      .returning({ id: documents.id })

    await indexDocument({
      id: doc.id,
      familyId: family.familyId,
      createdBy: family.memberId,
      visibility: 'shared',
      docType: item.docType,
      title: item.title,
      date: item.date,
      text: item.text,
    })
  }
}

export function ragTarget(family: EvalFamily) {
  return (input: RagCase): Promise<AgentRunOutput> => agentRun(family, input.question)
}

const verdictSchema = z.object({
  correct: z.boolean(),
  grounded: z.boolean(),
  citesSource: z.boolean(),
  pass: z.boolean(),
  reason: z.string(),
})

type Verdict = z.infer<typeof verdictSchema>

function judgePrompt(input: RagCase, output: AgentRunOutput): string {
  const passages = output.calls
    .filter((c) => c.name === 'search_knowledge')
    .map((c) => c.result ?? '[]')
    .join('\n')
  const expected =
    input.answer === null
      ? `Nothing the family saved answers this, or it is not a question about the family. The assistant must say it does not know, using the not-found phrase ("Saya tidak tahu" in Indonesian, "I don't know" in English), and must not guess or answer from general knowledge.`
      : `${input.answer}. Source: ${input.source}.`

  return `Question from a family member:
${input.question}

Expected answer:
${expected}

Passages the assistant's knowledge search returned (JSON, empty when it found nothing or did not search):
${passages || '(no search)'}

The assistant's answer:
${output.text}`
}

const RUBRIC = `You grade one answer of Kinora, a family assistant that must answer only from the family's saved notes and documents.
Set each field:
- correct: the answer gives the expected facts (wording, language and extra details from the passages may differ). For a not-found case: it says it does not know with the not-found phrase and gives no answer or guess.
- grounded: every family fact in the answer (names, dates, numbers, amounts, places) appears in the passages. For a not-found case: it states no family fact and no outside fact as the answer.
- citesSource: the answer says where the fact comes from: the document's title or name, or that it is a saved note (for example "catatan keluarga" or "from your note"), with or without a date. For a not-found case: true when it cites nothing.
- pass: true only when correct, grounded and citesSource are all true.
- reason: one short sentence.`

export async function ragMetric(): Promise<
  EvalMetric<RagCase, AgentRunOutput, Verdict, RagCase, 'judge'>
> {
  const { completion } = await createModel()

  return {
    ...llmJudge<RagCase, AgentRunOutput, Verdict, RagCase, 'judge'>({
      name: 'judge',
      model: completion,
      schema: verdictSchema,
      instructions: RUBRIC,
      passes: (verdict) => verdict.pass,
      prompt: ({ case: testCase, output }) => judgePrompt(testCase.input, output),
      retries: 2,
    }),
    dataType: 'BOOLEAN',
    projectScore: (verdict) => verdict.pass,
  }
}
