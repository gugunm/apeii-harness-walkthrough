# 0015 Evals

Status: Accepted

## Context

M11 asks for `pnpm eval` with extraction, tool-routing and RAG cases built from anonymized samples, scored and sent to Lens (PRD 06, S-71). The PRD counted 13 tool-routing cases, "one per tool", but the agent now has 15 tools (14 plugin tools and `web_search`). The owner chose the options below before the build.

## Decision

- **35 cases: 10 extraction, 15 tool routing (one per tool, `web_search` included), 10 RAG.** The PRD, the stories and the build plan now say 35.
- **Made-up samples.** `apps/api/evals/samples/` holds 10 documents rendered from HTML, with fictional people, schools and shops. The hand labels are in `apps/api/evals/cases/extraction.json`.
- **The evals live in `apps/api/evals/`,** because they run the API's own code: the Document Intake pipeline and the agent with the API's plugin services. Cases are JSON files in `cases/`, so a case found in testing is added without changing code. The runner uses the eval framework of `@anvia/core` (`runEvalSuite`, `llmJudge`), re-exported by `@apeii/agents`, and the Lens client's eval reporter. No new dependency.
- **Real runs on a throwaway family.** Each suite creates its own family (parent Rina, member Dika), seeds what its cases need and deletes the family, its uploads and its Qdrant points at the end. No real family data is read.
- **Scoring.**
  - Extraction: the sample goes through the real workflow (upload, read, classify, embed, extract). Fields are the document type and the kind, date and amount of each labelled item. An extra item with a date or an amount counts as a missed field. Score = fields matched / fields.
  - Tool routing: pass when any call to the expected tool carries every expected argument (exact, or `contains` for free text). Score = cases passed / cases.
  - RAG: an LLM judge (the harness chat model) answers correct, grounded, cites source and pass with a rubric; the runner prints each reply next to the verdict for spot checks. Score = cases passed / cases.
- **One case at a time,** and an agent run that throws (the model gateway answers 503 now and then) is retried twice. A wrong answer is never retried.
- `pnpm eval` exits with 1 when a suite is below its target (extraction 80%, tool routing 85%, RAG 75%), so it can gate a change.

## Consequences

- A run costs about 70 model calls and a few minutes.
- The judge is the same model as the agent, so it may share its blind spots; the printed replies are there to check it by hand.
- Dates in the cases are absolute (late 2026 and 2027); update them once they are in the past.
