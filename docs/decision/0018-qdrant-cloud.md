# 0018 Optional Qdrant Cloud

Status: Accepted

## Context

[0005](0005-qdrant-vector-store.md) runs Qdrant in Docker Compose. The owner wants to be able to use a Qdrant Cloud cluster, which requires an API key.

## Decision

- **Opt-in through the environment.** `QDRANT_URL` points at the cluster and `QDRANT_API_KEY` is sent as the `api-key` header. Without a key no header is sent, and the Docker container stays the default.
- **The API still creates the collection** and its payload indexes. Nothing is set up by hand in the Qdrant dashboard.

## Consequences

- Each point carries the chunk text, so with Qdrant Cloud family text leaves the server the family controls. Embeddings are still computed locally ([0012](0012-local-embeddings.md)).
- Local points are not copied, and there is no re-index command: documents uploaded before the switch are not searchable.
