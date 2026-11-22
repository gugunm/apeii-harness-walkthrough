# 0012 Local embeddings with multilingual-e5-small

Status: Accepted

## Context

RAG (M8) needs an embedding model. The PRD asks for a local one so no extra API sees family text ([PRD section 04](../plan/PRD.md)). Families write in Indonesian and English.

## Decision

- Model: `Xenova/multilingual-e5-small` (384 dimensions, 8-bit quantized, about 120 MB), run in the API process with `@huggingface/transformers`. The first call downloads the model; later calls use the local cache.
- The e5 models need a prefix: `passage: ` for stored text and `query: ` for a question. `module/knowledge/embed.ts` adds it. Vectors are normalized, the Qdrant collection `family_knowledge` uses cosine distance and size 384.
- Qdrant is called over its REST API with `fetch`; no client library.
- A search takes the top 5 points under the family and visibility filter and drops those below a cosine score of 0.82. e5 scores unrelated text high (measured: questions about a saved fact 0.83 to 0.92, out-of-scope questions 0.73 to 0.80), so the cut-off was measured, and the agent is also told to answer only from the passages and to say the not-found phrase otherwise.
- `onnxruntime-node` has its install script disabled in `pnpm-workspace.yaml` (`allowBuilds`); the prebuilt binaries in the package are enough on macOS and Linux CPU.

## Consequences

- No data leaves the machine for embeddings. The API process holds the model in memory (a few hundred MB) once loaded.
- The first embedding after a fresh install needs internet access to download the model. A self-hosted deployment should pre-warm the cache.
- Changing the model changes the vector size and scores: re-embed every document from Postgres, recreate the collection and re-measure the cut-off.
- A fixed cut-off misses weak cross-language matches (for example an Indonesian question about an English note). Rerank or lower it if recall matters more than precision.
