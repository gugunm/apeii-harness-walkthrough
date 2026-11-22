import { apiFetch } from '../api/client'

export type ChatMessage = {
  from: 'user' | 'agent'
  text: string
}

export function getChatHistory(): Promise<ChatMessage[]> {
  return apiFetch<ChatMessage[]>('/api/chat/messages')
}

export function sendChatMessage(message: string): Promise<{ reply: string }> {
  return apiFetch<{ reply: string }>('/api/chat/messages', { method: 'POST', body: { message } })
}
