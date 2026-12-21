import type { OrderPage, OrderQuery, OrderStatus, ProductionOrder } from './orders.types.ts'

// The repository will persist each write and its release record together.
export interface OrderRepository {
  findPage(query: OrderQuery): OrderPage
  findById(id: number): ProductionOrder | undefined
  insert(order: Omit<ProductionOrder, 'id'>, actorId: number): ProductionOrder
  updateStatus(id: number, status: OrderStatus, actorId: number): ProductionOrder
}
