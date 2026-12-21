import { expect, jest, test } from '@jest/globals'

import { manager, start, useApi } from './api.ts'
import type { LoginResponse } from '../src/types/user.types.ts'

const api = useApi('production')

test('signing in trims the username and returns only the public profile and access token', async () => {
  const { headers, body } = await api.request<LoginResponse>('POST', '/auth/login', 200, {
    json: { ...manager, username: `  ${manager.username}  ` },
  })

  expect(body).toEqual({
    user: { id: 1, username: manager.username },
    accessToken: expect.any(String),
  })
  expect(headers.get('cache-control')).toBe('no-store')
  const cookie = headers.get('set-cookie')
  expect(cookie).toMatch(/^sudu_refresh=[^;]+;/)
  for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/auth']) {
    expect(cookie?.split('; ')).toContain(attribute)
  }
  expect(cookie).toContain('Expires=' + new Date(start + 7 * 86_400_000).toUTCString())
  await api.request('GET', '/orders', 200, { token: body.accessToken })
  expect(api.actions()).toEqual(['auth.login'])
})

test('an unknown manager and a wrong password give the same failure and leave a valid session alone', async () => {
  const { token } = await api.login()
  for (const json of [{ ...manager, username: 'unknown' }, { ...manager, password: 'wrong' }]) {
    const { headers, body } = await api.request('POST', '/auth/login', 401, { json })
    expect(body).toEqual({ message: 'Invalid username or password.' })
    expect(headers.has('set-cookie')).toBe(false)
  }
  await api.request('GET', '/orders', 200, { token })
  expect(api.actions()).toEqual(['auth.login'])
})

test('missing or blank credentials identify both fields and extra fields are rejected', async () => {
  for (const json of [{}, { username: '  ', password: '\t' }]) {
    const { body } = await api.request('POST', '/auth/login', 400, { json })
    expect(body.fields).toEqual({ username: expect.any(Array), password: expect.any(Array) })
  }
  const extra = await api.request('POST', '/auth/login', 400, { json: { ...manager, role: 'manager' } })
  expect(extra.body).toEqual({ message: 'Unexpected request fields.' })
  expect(api.actions()).toEqual([])
})

test('ten failed sign-ins block the next attempt for 15 minutes, excluding successful logins', async () => {
  await api.login()
  for (let i = 0; i < 10; i++) {
    await api.request('POST', '/auth/login', 401, { json: { ...manager, password: 'incorrect' } })
  }
  const blocked = await api.request('POST', '/auth/login', 429, { json: manager })
  expect(blocked.body.message).toMatch(/too many login attempts/i)
  expect(blocked.headers.get('retry-after')).toBe('900')
  expect(blocked.headers.has('set-cookie')).toBe(false)
  jest.setSystemTime(start + 15 * 60_000)
  await api.login()
  expect(api.actions()).toEqual(['auth.login', 'auth.login'])
})
