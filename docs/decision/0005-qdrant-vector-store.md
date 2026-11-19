# 0005 Qdrant as the RAG vector store

Status: Accepted

## Context

The PRD planned pgvector on the main Postgres for RAG chunks. The data model ([docs/plan/data-model.md](../plan/data-model.md)) uses Qdrant instead.

## Decision

- Postgres stays the main database and source of truth (Drizzle, `@apeii/db`).
- Qdrant stores the RAG vectors: one collection `family_knowledge`, one point per chunk, with `family_id`, `visibility` and `created_by` in the payload.
- Every search filters by `family_id` and visibility before similarity.
- Qdrant runs as a container in Docker Compose next to Postgres.

## Consequences

- One more service to run and back up.
- No transaction across Postgres and Qdrant: write the Postgres record first, then the points. A failed embed marks the source `failed` and can be retried.
- Qdrant is an index; it can be rebuilt by re-embedding the Postgres sources.
