export type OrderStatus = 'Pending' | 'In Progress' | 'Completed'

export interface CreateOrderInput {
  productName: string
  quantity: number
  dueDate: string
}

export interface ProductionOrder extends CreateOrderInput {
  id: number
  status: OrderStatus
  priorityScore: number
}

// Parsed values after request validation. Raw query strings stay in the HTTP layer.
export interface OrderQuery {
  page: number
  pageSize: number
  status?: OrderStatus
  dueDate?: string
  priorityScore?: number
  sortBy?: 'status' | 'dueDate' | 'priorityScore'
  sortDirection?: 'asc' | 'desc'
}

export interface OrderPage {
  items: ProductionOrder[]
  total: number
}
