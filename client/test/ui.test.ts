import { expect, test } from 'vitest'
import { dashboard, expectNoRequest, openApp, order, page, reply, session } from './dashboard'

test('loading blocks conflicting actions, a failed list can retry, and empty states explain the result', async () => {
  const app = openApp()
  await reply('POST /api/auth/refresh', 200, session)
  expect(app.get('table').attributes('aria-busy')).toBe('true')
  expect(app.get('tbody[aria-hidden="true"]').findAll('tr').length).toBeGreaterThan(0)
  expect(app.get('.loading-screen[role="status"]').text()).toContain('Loading orders')
  expect(app.find('main button:enabled, header button:enabled').exists()).toBe(false)

  const failed = await reply('GET /api/orders', 'timeout')
  expect(app.get('[role="alert"]').text()).toContain('Request timed out')
  expect(app.find('nav').exists()).toBe(false)
  await app.get('[role="alert"] button').trigger('click')
  const retry = await reply('GET /api/orders', 200, page())
  expect(retry.query).toEqual(failed.query)
  expect(app.find('[role="alert"], .loading-screen').exists()).toBe(false)
  expect(app.get('[aria-haspopup="dialog"]').attributes('disabled')).toBeUndefined()
  expect(app.get('tbody [role="status"]').text()).toContain('No orders yet')

  await app.get('#filter-date').setValue('2032-03-02')
  await expectNoRequest()
  await app.get('#filter-date').setValue('2032-03-07')
  await expectNoRequest()
  await app.get('form.date').trigger('submit')
  const filtered = await reply('GET /api/orders', 200, page())
  expect(filtered.query.dueDate).toBe('2032-03-07')
  expect(app.get('tbody [role="status"]').text()).toContain('No matching orders')
})

test('the dialog links validation errors to inputs, uses the plant calendar and clears on reopen', async () => {
  const app = await dashboard()
  const trigger = app.get('[aria-haspopup="dialog"]')
  await trigger.trigger('click')
  const dialog = app.get('dialog')
  expect(dialog.element.open).toBe(true)
  expect(dialog.get('#due-date').attributes('min')).toBe('2032-03-01')
  await dialog.get('#product-name').setValue(' X ')
  await dialog.get('#quantity').setValue('0')
  await dialog.get('#due-date').setValue('2032-02-29')
  // Dispatch submit directly to exercise Vue's validation independently of native popups.
  await dialog.get('form').trigger('submit')
  await expectNoRequest()
  for (const [id, message] of [
    ['product-name', 'Enter at least 2 characters.'],
    ['quantity', 'Enter a positive number.'],
    ['due-date', 'Choose a date after today.'],
  ] as const) {
    const field = dialog.get(`#${id}`)
    expect(field.attributes('aria-invalid')).toBe('true')
    expect(dialog.get(`#${field.attributes('aria-describedby')}`).text()).toBe(message)
  }

  await dialog.get('#product-name').setValue('Valve')
  await dialog.get('#quantity').setValue('5')
  await dialog.get('#due-date').setValue('2032-03-01')
  await dialog.get('form').trigger('submit')
  await reply('POST /api/orders', 400, {
    message: 'Validation failed.', fields: { dueDate: ['Due date must be in the future.'] },
  })
  expect(dialog.element.open).toBe(true)
  expect(dialog.get('#due-hint').text()).toBe('Due date must be in the future.')
  expect(dialog.findAll('[aria-invalid="true"]')).toHaveLength(1)
  expect(dialog.get<HTMLInputElement>('#product-name').element.value).toBe('Valve')
  await dialog.get('[aria-label="Close dialog"]').trigger('click')
  await trigger.trigger('click')
  expect(dialog.find('[aria-invalid="true"], [role="alert"]').exists()).toBe(false)
  expect(dialog.get<HTMLInputElement>('#product-name').element.value).toBe('')
})

test('pagination recovers when the last page disappears and renders a zero priority correctly', async () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ ...order, id: order.id + i }))
  const app = await dashboard(page(items, { total: 11 }))
  expect(app.get('[aria-label="Previous page"]').attributes('disabled')).toBeDefined()
  await app.get('[aria-label="Next page"]').trigger('click')
  expect(app.get('table').attributes('aria-busy')).toBe('true')
  expect(app.find('nav button:enabled, nav select:enabled').exists()).toBe(false)
  const stale = await reply('GET /api/orders', 200, page([], { page: 2, total: 1 }))
  expect(stale.query.page).toBe('2')
  const only = { ...order, priorityScore: 0 }
  const corrected = await reply('GET /api/orders', 200, page([only]))
  expect(corrected.query.page).toBe('1')
  expect(app.get('tbody th').text()).toContain('PO-42')
  expect(app.get('time').attributes('datetime')).toBe(order.dueDate)
  expect(app.get('tbody .score').text()).toBe('0')
  expect(app.get('nav [aria-live]').text()).toMatch(/^1–1 of\s+1 order$/)
  expect(app.get('[aria-label="Next page"]').attributes('disabled')).toBeDefined()
  await app.get('[aria-label="Rows per page"]').setValue('25')
  const resized = await reply('GET /api/orders', 200, page([only], { pageSize: 25 }))
  expect(resized.query).toMatchObject({ pageSize: '25', page: '1' })
})
