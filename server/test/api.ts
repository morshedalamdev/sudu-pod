import { afterEach, beforeEach, expect, jest } from '@jest/globals'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import type { Server } from 'node:http'
import { promisify } from 'node:util'

import { createApp } from '../src/app.ts'
import { authConfig } from '../src/config/env.ts'
import { openDatabase } from '../src/db/index.ts'
import { seed } from '../src/db/seed.ts'
import type { CreateOrder, Order, OrderPage, OrderStatus } from '../src/types/order.types.ts'
import type { LoginResponse } from '../src/types/user.types.ts'

const schema = readFileSync(new URL('../src/db/schema.sql', import.meta.url), 'utf8')
export const manager = { username: 'test-manager', password: randomUUID() }

// Local noon before leap day keeps plant dates stable across host time zones.
export const start = new Date(2032, 1, 28, 12).getTime()
export const draft: CreateOrder = { productName: 'Valve', quantity: 100, dueDate: '2032-02-29' }

type Options = {
  json?: unknown
  raw?: string
  headers?: Record<string, string>
  token?: string
  cookie?: string
}
type Problem = { message: string, fields?: Record<string, string[]> }

export function useApi(mode: 'development' | 'production' = 'development') {
  const origin = mode === 'production' ? 'https://dashboard.example.test' : 'http://127.0.0.1:5173'
  let db: ReturnType<typeof openDatabase>
  let server: Server
  let base: string

  beforeEach(async () => {
    jest.useFakeTimers({ now: start, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })
    db = openDatabase(':memory:')
    db.exec(schema)
    await seed(db, manager.username, manager.password)
    const config = authConfig({
      NODE_ENV: mode,
      APP_ORIGINS: mode === 'production' ? origin : undefined,
      JWT_SECRET: randomBytes(32).toString('hex'),
    })
    server = createApp(db, config).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Expected a TCP listener')
    base = `http://127.0.0.1:${address.port}/api`
  })

  afterEach(async () => {
    jest.useRealTimers()
    if (server?.listening) await promisify(server.close.bind(server))()
    if (db?.open) db.close()
  })

  async function request<T = Problem>(method: string, path: string, expected: number | number[], options: Options = {}) {
    const { json, raw, headers, token, cookie } = options
    const response = await fetch(base + path, {
      method,
      headers: {
        Origin: origin,
        ...(json !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(cookie && { Cookie: cookie }),
        ...headers,
      },
      body: raw ?? JSON.stringify(json),
    })
    const text = await response.text()
    const { status } = response
    const allowed = Array.isArray(expected) ? expected : [expected]
    if (!allowed.includes(status)) {
      throw new Error(`${method} ${path} returned ${status}, expected ${allowed.join(' or ')}`)
    }
    if (status === 204) expect(text).toBe('')
    else expect(response.headers.get('content-type')).toMatch(/^application\/json\b/)
    return { status, body: (text ? JSON.parse(text) : undefined) as T, headers: response.headers }
  }

  async function login() {
    const { body, headers } = await request<LoginResponse>('POST', '/auth/login', 200, { json: manager })
    return { token: body.accessToken, cookie: refreshCookie(headers), user: body.user }
  }

  // Audit history has no public read endpoint.
  function actions() {
    return db.prepare('SELECT action FROM logs ORDER BY id').pluck().all()
  }

  return { request, login, actions, get db() { return db } }
}

// Only the cookie name and value travel back to the server.
export function refreshCookie(headers: Headers) {
  const value = headers.get('set-cookie')?.split(';')[0]
  if (!value?.startsWith('sudu_refresh=') || value === 'sudu_refresh=') {
    throw new Error('Expected a refresh cookie')
  }
  return value
}

export function useOrders() {
  const api = useApi()
  let token: string

  async function signIn() {
    token = (await api.login()).token
  }
  beforeEach(signIn)

  function request<T = Problem>(method: string, suffix: string, status: number | number[], options: Options = {}) {
    return api.request<T>(method, '/orders' + suffix, status, { token, ...options })
  }

  async function create(fields: Partial<CreateOrder> = {}, key?: string) {
    const headers = key ? { 'Idempotency-Key': key } : undefined
    return (await request<Order>('POST', '', 201, { json: { ...draft, ...fields }, headers })).body
  }

  async function update(id: number, status: OrderStatus) {
    return (await request<Order>('PATCH', `/${id}`, 200, { json: { status } })).body
  }

  async function list(query = '') {
    return (await request<OrderPage>('GET', query ? '?' + query : '', 200)).body
  }

  return { signIn, request, create, update, list, actions: api.actions, get db() { return api.db } }
}
