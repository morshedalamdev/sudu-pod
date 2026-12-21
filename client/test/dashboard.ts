import { flushPromises, mount } from '@vue/test-utils'
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, disposePinia } from 'pinia'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import type { Order, OrderPage } from '../src/types/order.types'

// Hold each request at the transport boundary so the test can inspect pending UI.
type Status = number | 'timeout'
const pending: {
  config: InternalAxiosRequestConfig
  respond: (status: Status, body: unknown) => void
}[] = []

const transport: AxiosAdapter = config => new Promise((resolve, reject) => {
  pending.push({
    config,
    respond(status, body) {
      if (status === 'timeout') {
        reject(new AxiosError('Timeout', 'ECONNABORTED', config))
        return
      }
      const response = { config, status, statusText: '', headers: {}, data: JSON.stringify(body) }
      if (status >= 400) reject(new AxiosError('Request failed', undefined, config, undefined, response))
      else resolve(response)
    },
  })
})

// The app creates its own Axios instance on import. Only that instance keeps the test adapter.
const original = axios.defaults.adapter
axios.defaults.adapter = transport
const { default: App } = await import('../src/App.vue').finally(() => {
  axios.defaults.adapter = original
})

function route({ config }: typeof pending[number]) {
  return `${config.method?.toUpperCase()} ${config.baseURL}${config.url}`
}

export async function expectNoRequest() {
  await flushPromises()
  expect(pending.map(route)).toEqual([])
}

export async function reply(expected: string, status: Status, body?: unknown) {
  await flushPromises()
  expect(pending.map(route)).toEqual([expected])
  const { config, respond } = pending.shift()!
  const url = new URL(axios.getUri(config), window.location.href)
  respond(status, body)
  await flushPromises()
  return {
    query: Object.fromEntries(url.searchParams),
    body: config.data && JSON.parse(config.data),
    authorization: config.headers.get('Authorization'),
    key: config.headers.get('Idempotency-Key'),
    withCredentials: config.withCredentials,
  }
}

let unmount: (() => void) | undefined

beforeEach(() => {
  // Already leap day in Shanghai, still February 28 in UTC.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2032-02-28T16:30:00Z'))
})

afterEach(async () => {
  await flushPromises()
  unmount?.()
  unmount = undefined
  sessionStorage.clear()
  vi.useRealTimers()
  expect(pending.splice(0).map(route), 'Unexpected requests').toEqual([])
})

export function openApp() {
  unmount?.()
  const pinia = createPinia()
  const app = mount(App, { attachTo: document.body, global: { plugins: [pinia] } })
  unmount = () => {
    app.unmount()
    disposePinia(pinia)
  }
  return app
}

export const session = { user: { id: 1, username: 'manager' }, accessToken: 'test-access' }
export const order: Order = {
  id: 42, productName: 'Valve', quantity: 2.5, dueDate: '2032-03-01', status: 'Pending', priorityScore: 61,
}

export function page(items: Order[] = [], overrides: Partial<OrderPage> = {}): OrderPage {
  return { items, page: 1, pageSize: 10, total: items.length, plantTimeZone: 'Asia/Shanghai', ...overrides }
}

export async function dashboard(initial = page()) {
  const app = openApp()
  await reply('POST /api/auth/refresh', 200, session)
  await reply('GET /api/orders', 200, initial)

  // jsdom has the dialog element but lacks the two native modal methods.
  const dialog = app.get('dialog').element
  dialog.showModal ??= () => { dialog.open = true }
  dialog.close ??= () => {
    dialog.open = false
    dialog.dispatchEvent(new Event('close'))
  }
  return app
}
