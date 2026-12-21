import { afterAll, afterEach, expect, jest, test } from '@jest/globals'
import Database from 'better-sqlite3'

import { OrdersRepository } from '../src/repositories/orders.repository.ts'
import { OrdersService } from '../src/services/orders.service.ts'
import type { Order, OrderListQuery } from '../src/types/order.types.ts'

const db = new Database(':memory:')
const repository = new OrdersRepository(db)
const service = new OrdersService(repository)
const pending: Order = {
  id: 42, productName: 'Valve', quantity: 20, dueDate: '2030-04-10',
  status: 'Pending', priorityScore: 35,
}

afterEach(() => { jest.restoreAllMocks() })
afterAll(() => { db.close() })

test('listing forwards the filters and sort and keeps the full count on the last page', async () => {
  const query: OrderListQuery = {
    page: 3, pageSize: 5, status: 'Pending', dueDate: pending.dueDate,
    sortBy: 'priorityScore', direction: 'desc',
  }
  const page = { items: [pending], total: 11, page: 3, pageSize: 5 }
  const list = jest.spyOn(repository, 'list').mockReturnValue(page)

  const result = await service.list({ ...query })

  expect(list).toHaveBeenCalledWith(query)
  expect(result).toEqual({ ...page, plantTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
})

test('skipping In Progress fails before any status write', async () => {
  jest.spyOn(repository, 'findById').mockReturnValue(pending)
  const update = jest.spyOn(repository, 'updateStatus').mockReturnValue(undefined)

  await expect(service.updateStatus(7, pending.id, 'Completed')).rejects.toMatchObject({ status: 409 })
  expect(update).not.toHaveBeenCalled()
})

test('a concurrent change between read and write returns a conflict without retrying', async () => {
  jest.spyOn(repository, 'findById').mockReturnValue(pending)
  const update = jest.spyOn(repository, 'updateStatus').mockReturnValue(undefined)

  await expect(service.updateStatus(7, pending.id, 'In Progress')).rejects.toMatchObject({ status: 409 })
  expect(update).toHaveBeenCalledWith(7, pending.id, 'Pending', 'In Progress')
  expect(update).toHaveBeenCalledTimes(1)
})
