import { tavily } from '@tavily/core'
import { requireEnv } from '../../utils'

export async function webSearch(query: string, maxResults = 5) {
  const client = tavily({ apiKey: requireEnv('TAVILY_API_KEY') })
  const { results } = await client.search(query, { maxResults })
  return results.map(({ title, url, content }) => ({ title, url, content }))
}
