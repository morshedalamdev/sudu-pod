import { expect, jest, test } from '@jest/globals'

import type { OrderPage } from '../src/types/order.types.ts'
import type { LoginResponse } from '../src/types/user.types.ts'
import { draft, manager, refreshCookie, start, useApi } from './api.ts'

const api = useApi()

test('expired access stops a write, then retrying with renewed access creates one order', async () => {
  const first = await api.login()
  const expiry = start + 15 * 60_000
  jest.setSystemTime(expiry - 1)
  await api.request('GET', '/orders', 200, { token: first.token })

  jest.setSystemTime(expiry)
  const rejected = await api.request('POST', '/orders', 401, { token: first.token, json: draft })
  expect(rejected.headers.get('www-authenticate')).toBe('Bearer')

  const renewed = await api.request<LoginResponse>('POST', '/auth/refresh', 200, { cookie: first.cookie })
  const token = renewed.body.accessToken
  expect(renewed.body.user).toEqual(first.user)
  expect(token).not.toBe(first.token)
  expect(renewed.headers.get('set-cookie')).not.toContain('; Secure')
  expect(refreshCookie(renewed.headers)).not.toBe(first.cookie)
  await api.request('POST', '/auth/refresh', 401, { cookie: first.cookie })
  await api.request('POST', '/orders', 201, { token, json: draft })
  const page = await api.request<OrderPage>('GET', '/orders', 200, { token })
  expect(page.body).toMatchObject({ total: 1, items: [draft] })
  expect(api.actions()).toEqual(['auth.login', 'auth.refresh', 'order.create'])
})

test('two tabs refreshing the same session receive only one usable replacement cookie', async () => {
  const { cookie } = await api.login()
  const renew = () => api.request('POST', '/auth/refresh', [200, 401], { cookie })
  const results = await Promise.all([renew(), renew()])
  expect(results.map(result => result.status).sort()).toEqual([200, 401])
  const winner = results.find(result => result.status === 200)!
  const loser = results.find(result => result.status === 401)!
  expect(loser.headers.has('set-cookie')).toBe(false)
  expect(api.actions()).toEqual(['auth.login', 'auth.refresh'])

  const replacement = refreshCookie(winner.headers)
  expect(replacement).not.toBe(cookie)
  await api.request('POST', '/auth/refresh', 200, { cookie: replacement })
})

test('renewal near day seven cannot extend either credential past the original deadline', async () => {
  const first = await api.login()
  const deadline = start + 7 * 86_400_000
  jest.setSystemTime(deadline - 60_000)
  const renewed = await api.request<LoginResponse>('POST', '/auth/refresh', 200, { cookie: first.cookie })
  expect(renewed.headers.get('set-cookie')).toContain('Expires=' + new Date(deadline).toUTCString())
  const token = renewed.body.accessToken
  const cookie = refreshCookie(renewed.headers)
  await api.request('GET', '/orders', 200, { token })

  jest.setSystemTime(deadline)
  await api.request('GET', '/orders', 401, { token })
  await api.request('POST', '/auth/refresh', 401, { cookie })
  expect(api.actions()).toEqual(['auth.login', 'auth.refresh'])
})

test('a new login supersedes the previous session and logout revokes both current credentials', async () => {
  const old = await api.login()
  const current = await api.login()
  await api.request('GET', '/orders', 401, { token: old.token })
  await api.request('POST', '/auth/refresh', 401, { cookie: old.cookie })
  await api.request('GET', '/orders', 200, { token: current.token })

  const logout = await api.request('POST', '/auth/logout', 204, { token: current.token })
  expect(logout.headers.get('set-cookie')).toMatch(/^sudu_refresh=; Path=\/api\/auth; Expires=.*1970/)
  await api.request('GET', '/orders', 401, { token: current.token })
  await api.request('POST', '/auth/refresh', 401, { cookie: current.cookie })
  await api.request('POST', '/auth/logout', 401, { token: current.token })
  expect(api.actions()).toEqual(['auth.login', 'auth.login', 'auth.logout'])
})

test('every order operation and logout require bearer access, with or without a refresh cookie', async () => {
  const { cookie } = await api.login()
  for (const [method, path, json] of [
    ['GET', '/orders', undefined],
    ['POST', '/orders', draft],
    ['PATCH', '/orders/1', { status: 'In Progress' }],
    ['POST', '/auth/logout', undefined],
  ] as const) {
    for (const value of [undefined, cookie]) {
      const result = await api.request(method, path, 401, { cookie: value, json })
      expect(result.headers.get('www-authenticate')).toBe('Bearer')
      expect(result.headers.get('cache-control')).toBe('no-store')
      expect(result.body).toEqual({ message: 'Sign in again.' })
    }
  }
  expect(api.actions()).toEqual(['auth.login'])
})

test('invalid or swapped credentials cannot stand in for access or refresh', async () => {
  const { token, cookie } = await api.login()
  const refresh = cookie.slice('sudu_refresh='.length)
  for (const authorization of ['Basic invalid', 'Bearer invalid', `Bearer ${refresh}`]) {
    await api.request('GET', '/orders', 401, { headers: { Authorization: authorization } })
  }
  for (const value of [undefined, 'sudu_refresh=invalid', `sudu_refresh=${token}`]) {
    const result = await api.request('POST', '/auth/refresh', 401, { token, cookie: value })
    expect(result.headers.has('www-authenticate')).toBe(false)
    expect(result.headers.has('set-cookie')).toBe(false)
  }
  expect(api.actions()).toEqual(['auth.login'])
})

test('a disallowed browser origin cannot sign in, renew, or log out the manager', async () => {
  const { token, cookie } = await api.login()
  const headers = { Origin: 'https://other.example.test' }
  for (const path of ['/auth/login', '/auth/refresh', '/auth/logout']) {
    const result = await api.request('POST', path, 403, { headers, token, cookie, json: manager })
    expect(result.body).toEqual({ message: 'Request origin not allowed.' })
    expect(result.headers.has('set-cookie')).toBe(false)
  }
  await api.request('GET', '/orders', 200, { token })
  expect(api.actions()).toEqual(['auth.login'])
})
