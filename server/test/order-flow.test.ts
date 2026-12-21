import { expect, jest, test } from '@jest/globals'
import { randomUUID } from 'node:crypto'

import { draft, start, useOrders } from './api.ts'

const orders = useOrders()

test('create a production order, start it, complete it and reopen the list', async () => {
  const created = await orders.create({ productName: '  Valve  ' })
  expect(created).toEqual({ ...draft, id: expect.any(Number), status: 'Pending', priorityScore: 80 })
  const started = await orders.update(created.id, 'In Progress')
  expect(started).toEqual({ ...created, status: 'In Progress' })
  const completed = await orders.update(created.id, 'Completed')
  expect(completed).toEqual({ ...created, status: 'Completed' })
  expect((await orders.list()).items).toEqual([completed])

  const history = orders.db.prepare(`
    SELECT actor_id, action, resource_id FROM logs WHERE resource_type = 'order' ORDER BY id
  `).all()
  expect(history).toEqual(['order.create', 'order.update', 'order.update'].map(action => ({
    actor_id: 1, action, resource_id: String(created.id),
  })))
})

test('two Unicode characters and a fractional positive quantity are valid', async () => {
  const input = { productName: '齿轮', quantity: 0.25 }
  expect(await orders.create(input)).toMatchObject(input)
})

test('repeated, skipped and backward actions leave the current status and history intact', async () => {
  const order = await orders.create()
  for (const [current, invalid] of [
    ['Pending', ['Pending', 'Completed']],
    ['In Progress', ['Pending', 'In Progress']],
    ['Completed', ['Pending', 'In Progress', 'Completed']],
  ] as const) {
    if (current !== 'Pending') await orders.update(order.id, current)
    for (const status of invalid) {
      const result = await orders.request('PATCH', `/${order.id}`, 409, { json: { status } })
      expect(result.body.message).toBe(`Cannot change order status from ${current} to ${status}.`)
    }
    expect((await orders.list()).items).toEqual([{ ...order, status: current }])
  }
  expect(orders.actions()).toEqual(['auth.login', 'order.create', 'order.update', 'order.update'])
})

test('retrying a create after production starts returns the original receipt without resetting the order', async () => {
  const key = randomUUID()
  const original = await orders.create({}, key)
  const started = await orders.update(original.id, 'In Progress')

  // Even if the due date is now today, the retry represents the original request.
  jest.setSystemTime(start + 86_400_000)
  await orders.signIn()
  expect(await orders.create({}, key)).toEqual(original)
  const conflict = await orders.request('POST', '', 409, {
    json: { ...draft, quantity: 101 }, headers: { 'Idempotency-Key': key },
  })
  expect(conflict.body.message).toMatch(/different order/)
  expect((await orders.list()).items).toEqual([started])
  expect(orders.actions()).toEqual(['auth.login', 'order.create', 'order.update', 'auth.login'])
})

test('duplicate submissions with one key create once and a fresh key allows an identical order', async () => {
  const key = randomUUID()
  const [first, second] = await Promise.all([orders.create({}, key), orders.create({}, key)])
  expect(second).toEqual(first)
  const separate = await orders.create({}, randomUUID())
  expect(separate.id).not.toBe(first.id)
  expect((await orders.list()).items).toEqual([first, separate])
  expect(orders.actions()).toEqual(['auth.login', 'order.create', 'order.create'])
})

test('two simultaneous start actions produce one update and one conflict', async () => {
  const order = await orders.create()
  const begin = () => orders.request('PATCH', `/${order.id}`, [200, 409], { json: { status: 'In Progress' } })
  const responses = await Promise.all([begin(), begin()])
  expect(responses.map(result => result.status).sort()).toEqual([200, 409])
  expect((await orders.list()).items).toEqual([{ ...order, status: 'In Progress' }])
  expect(orders.actions()).toEqual(['auth.login', 'order.create', 'order.update'])
})

test('a malformed request key fails before the order is written', async () => {
  const result = await orders.request('POST', '', 400, {
    json: draft, headers: { 'Idempotency-Key': 'not-a-uuid' },
  })
  expect(result.body).toEqual({ message: 'Invalid Idempotency-Key header.' })
  expect((await orders.list()).total).toBe(0)
})

test('missing fields and invalid product, quantity or calendar values return field errors without writes', async () => {
  const missing = await orders.request('POST', '', 400, { json: {} })
  expect(missing.body.fields).toEqual({
    productName: expect.any(Array), quantity: expect.any(Array), dueDate: expect.any(Array),
  })
  for (const [field, value] of [
    ['productName', '  '], ['productName', ' A '], ['productName', '🔩'], ['productName', 'ab\ud800'],
    ['quantity', 0], ['quantity', -1], ['quantity', '10'],
    ['dueDate', '2032-02-27'], ['dueDate', '2032-02-28'], ['dueDate', '2032-02-30'],
    ['dueDate', '2032-02-29T12:00:00Z'],
  ] as const) {
    const result = await orders.request('POST', '', 400, { json: { ...draft, [field]: value } })
    expect(result.body.fields?.[field]).toContainEqual(expect.any(String))
  }
  expect((await orders.list()).items).toEqual([])
  expect(orders.actions()).toEqual(['auth.login'])
})

test('create never accepts a client-supplied status or priority', async () => {
  const status = await orders.request('POST', '', 400, { json: { ...draft, status: 'Completed' } })
  expect(status.body.message).toMatch(/omit status/i)
  const priority = await orders.request('POST', '', 400, { json: { ...draft, priorityScore: 100 } })
  expect(priority.body).toEqual({ message: 'Unexpected request fields.' })
  expect(orders.actions()).toEqual(['auth.login'])
})

test('updating requires a positive ID, an existing order and only a valid status', async () => {
  const order = await orders.create()
  const json = { status: 'In Progress' }
  for (const id of ['0', '-1', '1.5', 'abc', '9007199254740992']) {
    const result = await orders.request('PATCH', `/${id}`, 400, { json })
    expect(result.body.fields?.id).toContainEqual(expect.any(String))
  }
  const missing = await orders.request('PATCH', `/${order.id + 1}`, 404, { json })
  expect(missing.body).toEqual({ message: 'Order not found.' })
  for (const invalid of [{}, { status: 'Cancelled' }, { ...json, quantity: 10 }]) {
    await orders.request('PATCH', `/${order.id}`, 400, { json: invalid })
  }
  expect((await orders.list()).items).toEqual([order])
  expect(orders.actions()).toEqual(['auth.login', 'order.create'])
})
