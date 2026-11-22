import { pipeline } from '@huggingface/transformers'

// Local embedding model (see docs/decision/0012-local-embeddings.md). The first call downloads it.
export const EMBEDDING_MODEL = 'Xenova/multilingual-e5-small'
export const VECTOR_SIZE = 384

type Extractor = (
  texts: string[],
  options: { pooling: 'mean'; normalize: boolean },
) => Promise<{ tolist(): number[][] }>

let extractor: Promise<Extractor> | undefined

function load(): Promise<Extractor> {
  extractor ??= (
    pipeline('feature-extraction', EMBEDDING_MODEL, { dtype: 'q8' }) as Promise<unknown>
  )
    .then((model) => model as Extractor)
    .catch((error) => {
      // Try again on the next call instead of caching a failed download.
      extractor = undefined
      throw error
    })

  return extractor
}

/**
 * Unit-length vectors, one per text. The e5 models want a prefix: "passage: " for text that is
 * stored and "query: " for a question.
 */
export async function embed(texts: string[], kind: 'passage' | 'query'): Promise<number[][]> {
  const model = await load()
  const output = await model(
    texts.map((text) => `${kind}: ${text}`),
    { pooling: 'mean', normalize: true },
  )

  return output.tolist()
}
