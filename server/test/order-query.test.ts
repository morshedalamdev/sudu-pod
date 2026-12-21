import { expect, test } from '@jest/globals'

import { draft, useOrders } from './api.ts'

const orders = useOrders()

test('the first visit returns an empty page with defaults and the plant time zone', async () => {
  expect(await orders.list()).toEqual({
    items: [], total: 0, page: 1, pageSize: 10,
    plantTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  expect(orders.actions()).toEqual(['auth.login'])
})

test('filter first, then paginate tied dates by ID without losing the filtered total', async () => {
  const excluded = await orders.create()
  await orders.update(excluded.id, 'In Progress')
  const first = await orders.create({ productName: 'Pump' })
  const second = await orders.create({ productName: 'Pipe' })
  const third = await orders.create({ productName: 'Seal' })
  const query = 'status=Pending&pageSize=2'
  expect(await orders.list(query)).toMatchObject({ items: [first, second], total: 3, page: 1, pageSize: 2 })
  expect(await orders.list(query + '&page=2')).toMatchObject({ items: [third], total: 3, page: 2 })
  expect(await orders.list(query + '&page=3')).toMatchObject({ items: [], total: 3, page: 3 })
  expect((await orders.list(query + '&direction=desc')).items).toEqual([third, second])
})

test('status, due date and priority filters work individually and together', async () => {
  const pending = await orders.create()
  const inProgress = await orders.update((await orders.create()).id, 'In Progress')
  const smaller = await orders.create({ quantity: 1 })
  const later = await orders.create({ dueDate: '2032-03-01' })
  const history = orders.actions()

  expect((await orders.list('status=In+Progress')).items).toEqual([inProgress])
  expect((await orders.list(`dueDate=${draft.dueDate}`)).items).toEqual([pending, inProgress, smaller])
  expect((await orders.list('priorityScore=80')).items).toEqual([pending, inProgress])
  const combined = `status=Pending&dueDate=${draft.dueDate}&priorityScore=80`
  expect(await orders.list(combined)).toMatchObject({ items: [pending], total: 1 })
  expect(await orders.list(`status=Completed&dueDate=${later.dueDate}`)).toMatchObject({ items: [], total: 0 })
  expect(orders.actions()).toEqual(history)
})

test('scores at both ends of the scale are selectable, including zero', async () => {
  const low = await orders.create({ quantity: 0.1, dueDate: '2099-01-01' })
  const high = await orders.create({ quantity: 100_000 })
  expect([low.priorityScore, high.priorityScore]).toEqual([0, 100])
  expect((await orders.list('priorityScore=0')).items).toEqual([low])
  expect((await orders.list('priorityScore=100&pageSize=100')).items).toEqual([high])
})

test('sorts by production stage, calendar date or numeric priority in either direction', async () => {
  const large = await orders.create()
  const small = await orders.create({ quantity: 1, dueDate: '2032-03-02' })
  const delayed = await orders.create({ quantity: 1_000, dueDate: '2032-03-01' })
  const later = await orders.create({ quantity: 30, dueDate: '2032-03-03' })
  await orders.update(large.id, 'In Progress')
  const completed = await orders.update(large.id, 'Completed')
  const started = await orders.update(delayed.id, 'In Progress')

  for (const [key, ascending] of [
    ['status', [small, later, started, completed]],
    ['dueDate', [completed, started, small, later]],
    ['priorityScore', [small, later, completed, started]],
  ] as const) {
    expect((await orders.list(`sortBy=${key}&direction=asc`)).items).toEqual(ascending)
    expect((await orders.list(`sortBy=${key}&direction=desc`)).items).toEqual([...ascending].reverse())
  }
})

test('invalid paging, filters and sorting report the offending query field', async () => {
  for (const query of [
    'page=0', 'page=1.5', 'page=2147483648', 'page=1&page=2',
    'pageSize=0', 'pageSize=101', 'status=Unknown', 'dueDate=2032-02-30',
    'priorityScore=-1', 'priorityScore=101', 'priorityScore=0.5',
    'sortBy=quantity', 'direction=up',
  ]) {
    const result = await orders.request('GET', '?' + query, 400)
    expect(result.body.fields).toHaveProperty(query.split('=')[0]!, expect.any(Array))
  }
  const unknown = await orders.request('GET', '?search=Valve', 400)
  expect(unknown.body).toEqual({ message: 'Unexpected request fields.' })
  expect(orders.actions()).toEqual(['auth.login'])
})
