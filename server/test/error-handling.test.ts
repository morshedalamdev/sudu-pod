import { expect, test } from '@jest/globals'
import { randomUUID } from 'node:crypto'

import { draft, useApi } from './api.ts'
import type { Order, OrderPage } from '../src/types/order.types.ts'

const api = useApi()

// Fail the last step of a write transaction in the test's private database.
function rejectLogWrites() {
  api.db.exec(`
    CREATE TEMP TRIGGER reject_log BEFORE INSERT ON logs
    BEGIN SELECT RAISE(ABORT, 'internal storage detail'); END
  `)
}

test('malformed JSON, oversized bodies and unsupported encodings return clear errors', async () => {
  for (const [raw, headers, status, message] of [
    ['{"username":', {}, 400, 'Invalid JSON.'],
    [JSON.stringify({ value: 'x'.repeat(16 * 1024) }), {}, 413, 'Request too large.'],
    ['{}', { 'Content-Type': 'application/json; charset=iso-8859-1' }, 415, 'Unsupported request encoding.'],
    ['{}', { 'Content-Encoding': 'unsupported' }, 415, 'Unsupported request encoding.'],
  ] as const) {
    const result = await api.request('POST', '/auth/login', status, {
      raw, headers: { 'Content-Type': 'application/json', ...headers },
    })
    expect(result.body).toEqual({ message })
  }
  expect(api.actions()).toEqual([])
})

test('wrong content types and JSON arrays are rejected by the form endpoints', async () => {
  const login = await api.request('POST', '/auth/login', 400, { raw: 'plain text' })
  expect(login.body).toEqual({ message: 'Send the login form as JSON.' })
  const { token } = await api.login()
  for (const [method, path] of [['POST', '/orders'], ['PATCH', '/orders/1']] as const) {
    const media = await api.request(method, path, 415, { token, raw: 'plain text' })
    expect(media.body).toEqual({ message: 'Send the request body as application/json.' })
    const array = await api.request(method, path, 400, { token, json: [] })
    expect(array.body).toEqual({ message: 'Expected a JSON object.' })
  }
  expect(api.actions()).toEqual(['auth.login'])
})

test('malformed URL parameters, unknown paths and unsupported methods return JSON', async () => {
  const { token } = await api.login()
  const malformed = await api.request('PATCH', '/orders/%ZZ', 400, { token, json: { status: 'Completed' } })
  expect(malformed.body).toEqual({ message: 'Malformed URL parameter.' })
  for (const [method, path] of [['GET', '/missing'], ['DELETE', '/orders/1']] as const) {
    const unknown = await api.request(method, path, 404, { token })
    expect(unknown.body).toEqual({ message: 'Route not found.' })
  }
})

test('a failed audit write rolls back the order and request key, so a retry can safely succeed', async () => {
  const { token } = await api.login()
  const options = { token, json: draft, headers: { 'Idempotency-Key': randomUUID() } }
  rejectLogWrites()
  const failed = await api.request('POST', '/orders', 500, options)
  expect(failed.body).toEqual({ message: 'Unexpected server error.' })
  const page = await api.request<OrderPage>('GET', '/orders', 200, { token })
  expect(page.body).toMatchObject({ items: [], total: 0 })
  expect(api.db.prepare('SELECT COUNT(*) FROM order_logs').pluck().get()).toBe(0)
  expect(api.actions()).toEqual(['auth.login'])

  api.db.exec('DROP TRIGGER reject_log')
  const retry = await api.request<Order>('POST', '/orders', 201, options)
  expect(retry.body).toMatchObject({ ...draft, status: 'Pending' })
  expect(api.actions()).toEqual(['auth.login', 'order.create'])
})

test('a failed status write keeps the order pending and allows the action to be retried', async () => {
  const { token } = await api.login()
  const { body: order } = await api.request<Order>('POST', '/orders', 201, { token, json: draft })
  const path = `/orders/${order.id}`
  const options = { token, json: { status: 'In Progress' } }
  rejectLogWrites()
  await api.request('PATCH', path, 500, options)
  const page = await api.request<OrderPage>('GET', '/orders', 200, { token })
  expect(page.body.items).toEqual([order])
  api.db.exec('DROP TRIGGER reject_log')
  await api.request('PATCH', path, 200, options)
  expect(api.actions()).toEqual(['auth.login', 'order.create', 'order.update'])
})

test('a storage failure during refresh leaves the original session usable', async () => {
  const { token, cookie } = await api.login()
  rejectLogWrites()
  const failed = await api.request('POST', '/auth/refresh', 500, { cookie })
  expect(failed.headers.has('set-cookie')).toBe(false)
  expect(failed.body).toEqual({ message: 'Unexpected server error.' })
  api.db.exec('DROP TRIGGER reject_log')
  await api.request('GET', '/orders', 200, { token })
  await api.request('POST', '/auth/refresh', 200, { cookie })
  expect(api.actions()).toEqual(['auth.login', 'auth.refresh'])
})
