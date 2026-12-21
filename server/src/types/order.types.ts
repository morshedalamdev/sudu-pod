import type { z } from 'zod'

import type { createBodySchema, listQuerySchema, status } from '../schemas/orders.schema.ts'

export type OrderListQuery = z.infer<typeof listQuerySchema>
export type OrderQuery = Partial<OrderListQuery>
export type CreateOrder = z.infer<typeof createBodySchema>
export type OrderStatus = z.infer<typeof status>
export type Order = CreateOrder & { id: number; status: OrderStatus; priorityScore: number }
export type OrderPage = {
    items: Order[]
    total: number
    page: number
    pageSize: number
    plantTimeZone: string
}