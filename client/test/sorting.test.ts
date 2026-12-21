import { expect, test } from 'vitest'
import { dashboard, expectNoRequest, order, page, reply } from './dashboard'
import type { Order } from '../src/types/order.types'

const pump: Order = {
  ...order, id: 43, productName: 'Pump', dueDate: '2032-03-04', status: 'Completed', priorityScore: 50,
}
const gear: Order = {
  ...order, id: 41, productName: 'Gear', dueDate: '2032-03-02', quantity: 300, status: 'In Progress', priorityScore: 86,
}

test('table sorting reverses due dates and starts priority ascending before reversing it', async () => {
  // Neither date nor priority ordering matches ID order.
  const app = await dashboard(page([order, gear, pump]))
  const ids = () => app.findAll('tbody th').map(cell => cell.text().split('PO-').pop())
  expect(app.get('th[aria-sort="ascending"]').text()).toBe('Due date')
  expect(ids()).toEqual(['42', '41', '43'])

  await app.get('th[aria-sort] button').trigger('click')
  const byDate = await reply('GET /api/orders', 200, page([pump, gear, order]))
  expect(byDate.query).toEqual({ page: '1', pageSize: '10', sortBy: 'dueDate', direction: 'desc' })
  expect(app.get('th[aria-sort="descending"]').text()).toBe('Due date')
  expect(ids()).toEqual(['43', '41', '42'])

  await app.get('th.priorityScore button').trigger('click')
  const byPriority = await reply('GET /api/orders', 200, page([pump, order, gear]))
  expect(byPriority.query).toMatchObject({ sortBy: 'priorityScore', direction: 'asc' })
  expect(app.findAll('th[aria-sort]')).toHaveLength(1)
  expect(app.get('th[aria-sort="ascending"]').text()).toBe('Priority')
  expect(ids()).toEqual(['43', '42', '41'])

  await app.get('th[aria-sort] button').trigger('click')
  const reversed = await reply('GET /api/orders', 200, page([gear, order, pump]))
  expect(reversed.query).toMatchObject({ sortBy: 'priorityScore', direction: 'desc' })
  expect(ids()).toEqual(['41', '42', '43'])
})

test('compact status sort resets page two and keeps the active status and date filters', async () => {
  const item: Order = { ...order, status: 'In Progress' }
  const items = Array.from({ length: 11 }, (_, i) => ({ ...item, id: item.id + i }))
  const first = page(items.slice(0, 10), { total: 11 })
  const app = await dashboard(first)
  const inProgress = app.findAll('[aria-pressed]').find(button => button.text() === 'In Progress')!
  await inProgress.trigger('click')
  const filtered = await reply('GET /api/orders', 200, first)
  expect(filtered.query.status).toBe('In Progress')
  expect(inProgress.attributes('aria-pressed')).toBe('true')
  await app.get('#filter-date').setValue(order.dueDate)
  await expectNoRequest()
  await app.get('form.date').trigger('submit')
  const dated = await reply('GET /api/orders', 200, first)
  expect(dated.query.dueDate).toBe(order.dueDate)
  await app.get('[aria-label="Next page"]').trigger('click')
  const next = await reply('GET /api/orders', 200, page(items.slice(10), { page: 2, total: 11 }))
  expect(next.query.page).toBe('2')
  expect(app.get('nav [aria-live]').text()).toMatch(/^11–11 of\s+11 orders$/)

  await app.get('#sort-field').setValue('status')
  const sorted = await reply('GET /api/orders', 200, first)
  expect(sorted.query).toEqual({
    page: '1', pageSize: '10', status: 'In Progress', dueDate: order.dueDate, sortBy: 'status', direction: 'asc',
  })
  expect(app.get('th[aria-sort="ascending"]').text()).toBe('Status')
  await app.get('[aria-label="Sort descending"]').trigger('click')
  const reversed = page(items.slice(1).reverse(), { total: 11 })
  const descending = await reply('GET /api/orders', 200, reversed)
  expect(descending.query).toEqual({ ...sorted.query, direction: 'desc' })
  expect(app.get('th[aria-sort="descending"]').text()).toBe('Status')
  expect(app.get('tbody th').text()).toContain('PO-52')

  await app.get('[aria-label="Clear due date"]').trigger('click')
  const cleared = await reply('GET /api/orders', 200, reversed)
  expect(cleared.query).not.toHaveProperty('dueDate')
  expect(cleared.query.status).toBe('In Progress')
})
