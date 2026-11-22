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
      {
        // Runs through an OpenAI-compatible gateway (OPENAI_BASE_URL), not api.openai.com:
        // set OPENAI_API_KEY to the gateway key and OPENAI_DEFAULT_MODEL=zai-org/GLM-5.3-Flash locally.
        id: 'zai-org/GLM-5.3-Flash',
        label: 'GLM 5.3 Flash (OpenAI-compatible gateway)',
        provider: 'openai',
        api: 'chat',
        contextWindow: 1_000_000,
        maxOutputTokens: 48_000,
      },
    ],
  },
} satisfies HarnessConfig
