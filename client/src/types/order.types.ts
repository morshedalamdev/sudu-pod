export type OrderStatus =
  | 'Pending'
  | 'In Progress'
  | 'Completed'

export type SortField =
  | 'status'
  | 'dueDate'
  | 'priorityScore'

export type SortDirection = 'asc' | 'desc'

export interface CreateOrder {
  productName: string
  quantity: number
  dueDate: string
}

export interface Order extends CreateOrder {
  id: number
  status: OrderStatus
  priorityScore: number
}

export interface OrderPage {
  items: Order[]
  page: number
  pageSize: number
  total: number
  plantTimeZone: string
}

export interface OrderFilters {
  status?: OrderStatus
  dueDate?: string
  sortBy: SortField
  direction: SortDirection
}

export interface OrderListQuery extends OrderFilters {
  page: number
  pageSize: number
  priorityScore?: number
}

export type OrderQuery = Partial<OrderListQuery>

export type OrderErrors = Partial<Record<keyof CreateOrder, string[]>>