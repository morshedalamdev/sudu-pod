import { expect, test } from 'vitest'
import { dashboard, order, page, reply, session } from './dashboard'

async function submitOrder() {
  const app = await dashboard()
  await app.get('[aria-haspopup="dialog"]').trigger('click')
  await app.get('#product-name').setValue('  Valve  ')
  await app.get('#quantity').setValue('2.5')
  await app.get('#due-date').setValue('2032-03-01')
  await app.get('dialog button[type="submit"]').trigger('click')
  return app
}

test('create once across an access renewal, then start and complete the returned order', async () => {
  const app = await submitOrder()
  expect(app.get('dialog form').attributes('aria-busy')).toBe('true')
  expect(app.find('dialog :enabled').exists()).toBe(false)
  const first = await reply('POST /api/orders', 401, { message: 'Sign in again.' })
  expect(first.body).toEqual({ productName: 'Valve', quantity: 2.5, dueDate: '2032-03-01' })
  expect(first.key).toMatch(/^[0-9a-f-]{36}$/i)
  expect(first.authorization).toBe('Bearer test-access')
  await reply('POST /api/auth/refresh', 200, { ...session, accessToken: 'renewed' })
  const retry = await reply('POST /api/orders', 201, order)
  expect(retry).toMatchObject({ body: first.body, key: first.key, authorization: 'Bearer renewed' })
  await reply('GET /api/orders', 200, page([order]))
  expect(app.get('dialog').element.open).toBe(false)
  expect(app.get('tbody').text()).toContain('Pending')

  expect(app.get('.success-message').text())
    .toBe('Order PO-42 created successfully.')

  for (const [action, status] of [['Start', 'In Progress'], ['Complete', 'Completed']] as const) {
    const button = app.get('tbody button')
    expect(button.text()).toContain(action)
    await button.trigger('click')
    expect(button.attributes('aria-busy')).toBe('true')
    expect(app.get('[aria-haspopup="dialog"]').attributes('disabled')).toBeDefined()
    const updated = { ...order, status }
    const patch = await reply('PATCH /api/orders/42', 200, updated)
    expect(patch.body).toEqual({ status })
    expect(patch.authorization).toBe('Bearer renewed')
    await reply('GET /api/orders', 200, page([updated]))
    expect(app.get('tbody').text()).toContain(status)
  }
  expect(app.find('tbody button').exists()).toBe(false)
  expect(app.get('tbody').text()).toContain('No further actions')
})

test('a timeout survives a reload and Retry saved order reuses the original key and body', async () => {
  const app = await submitOrder()
  const first = await reply('POST /api/orders', 'timeout')
  expect(first.key).toBeTruthy()
  expect(app.get('dialog').element.open).toBe(false)
  expect(app.get('section').text()).toContain('Order unconfirmed')

  // Remount the entire app with a new Pinia instance but the same tab storage.
  const restored = await dashboard()
  expect(restored.get('section').text()).toContain('Valve')
  expect(restored.get('[aria-haspopup="dialog"]').attributes('disabled')).toBeDefined()
  await restored.get('section button').trigger('click')
  const retry = await reply('POST /api/orders', 201, order)
  expect(retry).toMatchObject({ key: first.key, body: first.body })
  await reply('GET /api/orders', 200, page([order]))
  expect(restored.find('section').exists()).toBe(false)
  expect(restored.get('tbody').text()).toContain('Valve')
  expect(restored.get('.success-message').text())
    .toBe('Order PO-42 confirmed successfully.')
  expect(document.activeElement).toBe(restored.get('[aria-haspopup="dialog"]').element)

  const reopened = await dashboard(page([order]))
  expect(reopened.text()).not.toContain('Retry saved order')
  expect(reopened.get('[aria-haspopup="dialog"]').attributes('disabled')).toBeUndefined()
})

test('a stale order action reports the conflict and reloads the server status', async () => {
  const app = await dashboard(page([order]))
  await app.get('tbody button').trigger('click')
  const message = 'Cannot change order status from In Progress to In Progress.'
  await reply('PATCH /api/orders/42', 409, { message })
  await reply('GET /api/orders', 200, page([{ ...order, status: 'In Progress' }]))
  expect(app.get('[role="alert"]').text()).toBe(message)
  expect(app.get('tbody button').text()).toContain('Complete')
})

test('failed renewal stops a create and keeps its saved draft out of a different session', async () => {
  const app = await submitOrder()
  await reply('POST /api/orders', 401, { message: 'Sign in again.' })
  await reply('POST /api/auth/refresh', 401, { message: 'Sign in again.' })
  expect(app.get('h1').text()).toBe('Welcome back')
  expect(app.find('table, dialog').exists()).toBe(false)

  await app.get('#username').setValue('other')
  await app.get('#password').setValue('sample')
  await app.get('form').trigger('submit')
  await reply('POST /api/auth/login', 200, { user: { id: 2, username: 'other' }, accessToken: 'other-access' })
  const list = await reply('GET /api/orders', 200, page())
  expect(list.authorization).toBe('Bearer other-access')
  expect(app.text()).not.toContain('Valve')
  expect(app.text()).not.toContain('Retry saved order')
  expect(app.get('[aria-haspopup="dialog"]').attributes('disabled')).toBeUndefined()
})
