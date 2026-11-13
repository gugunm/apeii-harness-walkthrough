import { createTool, z } from '@apeii/plugins-client'

const currentTime = createTool({
  name: 'current_time',
  description: 'Get the current date and time as an ISO string.',
  inputSchema: z.object({}),
  execute: () => new Date().toISOString(),
})

export const tools = [currentTime]
