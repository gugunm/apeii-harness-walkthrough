import { VECTOR_SIZE } from './embed'

// Qdrant is an index over the Postgres sources (docs/decision/0005-qdrant-vector-store.md).
// Plain REST calls: a client library is not worth a dependency for these four.
const COLLECTION = 'family_knowledge'
const keywordFields = ['family_id', 'visibility', 'created_by', 'source_id']

export type Condition =
  | { key: string; match: { value: string } }
  | { must?: Condition[]; should?: Condition[] }

export type Filter = { must: Condition[] }

export type PointPayload = {
  family_id: string
  visibility: string
  created_by: string
  doc_type: string
  source: string
  source_id: string
  date: string
  text: string
}

export type Hit = { id: string; score: number; payload: PointPayload }

function baseUrl(): string {
  return process.env.QDRANT_URL ?? 'http://localhost:63333'
}

async function call(path: string, method: string, body?: unknown): Promise<Response> {
  const headers = new Headers({ 'content-type': 'application/json' })
  // Qdrant Cloud needs a key (docs/decision/0018); the local container has none.
  const apiKey = process.env.QDRANT_API_KEY

  if (apiKey) headers.set('api-key', apiKey)

  return fetch(`${baseUrl()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

// Error messages carry the status only, never the payload: points hold family text.
async function ok(response: Response, what: string): Promise<Response> {
  if (!response.ok) throw new Error(`Qdrant ${what} failed with ${response.status}`)

  return response
}

let ready: Promise<void> | undefined

async function createCollection(): Promise<void> {
  const existing = await call(`/collections/${COLLECTION}`, 'GET')

  if (existing.status === 404) {
    await ok(
      await call(`/collections/${COLLECTION}`, 'PUT', {
        vectors: { size: VECTOR_SIZE, distance: 'Cosine' },
      }),
      'create collection',
    )
  } else {
    const data = (await (await ok(existing, 'get collection')).json()) as {
      result: { config: { params: { vectors: { size: number } } } }
    }
    const size = data.result.config.params.vectors.size

    // A collection built for another embedding model cannot take these vectors.
    if (size !== VECTOR_SIZE) {
      throw new Error(
        `Qdrant collection ${COLLECTION} has vector size ${size}, expected ${VECTOR_SIZE}`,
      )
    }
  }

  // Creating an index that exists is a no-op, so a run that stopped halfway is completed here.
  for (const field of keywordFields) {
    await ok(
      await call(`/collections/${COLLECTION}/index?wait=true`, 'PUT', {
        field_name: field,
        field_schema: 'keyword',
      }),
      'create index',
    )
  }
}

/** Creates the `family_knowledge` collection and its payload indexes once per process. */
export function ensureCollection(): Promise<void> {
  ready ??= createCollection().catch((error) => {
    ready = undefined
    throw error
  })

  return ready
}

export async function upsertPoints(
  points: { id: string; vector: number[]; payload: PointPayload }[],
): Promise<void> {
  await ensureCollection()
  await ok(
    await call(`/collections/${COLLECTION}/points?wait=true`, 'PUT', { points }),
    'upsert points',
  )
}

/** Nearest points under a filter, best first, with their payload. */
export async function searchPoints(
  vector: number[],
  filter: Filter,
  limit: number,
): Promise<Hit[]> {
  await ensureCollection()

  const response = await ok(
    await call(`/collections/${COLLECTION}/points/query`, 'POST', {
      query: vector,
      filter,
      limit,
      with_payload: true,
    }),
    'search',
  )
  const data = (await response.json()) as { result: { points: Hit[] } }

  return data.result.points
}

export async function deletePoints(filter: Filter): Promise<void> {
  await ensureCollection()
  await ok(
    await call(`/collections/${COLLECTION}/points/delete?wait=true`, 'POST', { filter }),
    'delete points',
  )
}
