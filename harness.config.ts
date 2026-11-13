import type { HarnessConfig } from '@apeii/agents'

export default {
  prompt: './prompts/system.md',
  plugins: './plugins',
  models: {
    default: 'gpt-5',
    available: [
      {
        id: 'gpt-5',
        label: 'GPT-5',
        provider: 'openai',
        contextWindow: 400_000,
        maxOutputTokens: 128_000,
        reasoningEfforts: ['minimal', 'low', 'medium', 'high'],
        defaultReasoningEffort: 'medium',
      },
      {
        id: 'gpt-5-mini',
        label: 'GPT-5 mini',
        provider: 'openai',
        contextWindow: 400_000,
        maxOutputTokens: 128_000,
        reasoningEfforts: ['minimal', 'low', 'medium', 'high'],
        defaultReasoningEffort: 'low',
      },
    ],
  },
} satisfies HarnessConfig
