import { ApiError, apiFetch } from '../api/client'

export type FamilyInfo = {
  id: string
  name: string
  timezone: string
}

export type MyFamily = FamilyInfo & {
  role: 'parent' | 'member'
}

export type Member = {
  id: string
  displayName: string
  role: 'parent' | 'member'
  hasLogin: boolean
  isOwner: boolean
}

export type AddMemberInput = {
  displayName: string
  role: 'parent' | 'member'
  email?: string
  password?: string
}

export async function getMyFamily(): Promise<MyFamily | null> {
  try {
    return await apiFetch<MyFamily>('/api/families/mine')
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }

    throw error
  }
}

export function createFamily(name: string): Promise<FamilyInfo> {
  return apiFetch<FamilyInfo>('/api/families', { method: 'POST', body: { name } })
}

export function listMembers(): Promise<Member[]> {
  return apiFetch<Member[]>('/api/families/mine/members')
}

export function addMember(input: AddMemberInput): Promise<Member> {
  return apiFetch<Member>('/api/families/mine/members', { method: 'POST', body: input })
}

export function removeMember(id: string): Promise<void> {
  return apiFetch<void>(`/api/families/mine/members/${id}`, { method: 'DELETE' })
}

export type McpTokenStatus = {
  active: boolean
  createdAt: string | null
  lastUsedAt: string | null
}

export function getMcpTokenStatus(): Promise<McpTokenStatus> {
  return apiFetch<McpTokenStatus>('/api/mcp-token')
}

/** Revokes any active token and returns the new one. It is shown once and never again. */
export async function createMcpToken(): Promise<string> {
  return (await apiFetch<{ token: string }>('/api/mcp-token', { method: 'POST' })).token
}

export function revokeMcpToken(): Promise<void> {
  return apiFetch<void>('/api/mcp-token', { method: 'DELETE' })
}
