import type {
  CreateOrderInput,
  OrderPage,
  OrderQuery,
  OrderStatus,
  ProductionOrder,
} from './orders.types.ts'

// Owns business rules. Keep Express and SQLite out of this contract.
export interface OrderService {
  list(query: OrderQuery): OrderPage
  create(input: CreateOrderInput, actorId: number): ProductionOrder
  updateStatus(id: number, status: OrderStatus, actorId: number): ProductionOrder
}
