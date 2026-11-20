import { describe, expect, test } from 'vitest'
import { app } from '../app'

const origin = 'http://localhost:5174'

describe('CORS', () => {
  test('allows the mobile app origin', async () => {
    const response = await app.request('/api/auth/list-sessions', {
      headers: { origin },
    })

    expect(response.headers.get('access-control-allow-origin')).toBe(origin)
  })

  test('allows the Capacitor http origin (androidScheme http)', async () => {
    const response = await app.request('/api/auth/list-sessions', {
      headers: { origin: 'http://localhost' },
    })

    expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost')
  })

  test('rejects an unknown origin', async () => {
    const response = await app.request('/api/auth/get-session', {
      method: 'OPTIONS',
      headers: { origin: 'http://evil.example', 'access-control-request-method': 'GET' },
    })

    expect(response.headers.get('access-control-allow-origin')).not.toBe('http://evil.example')
  })
})
