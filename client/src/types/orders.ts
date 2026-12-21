export type OrderStatus = 'Pending' | 'In Progress' | 'Completed'
export type SortField = 'status' | 'dueDate' | 'priorityScore'

export interface Order {
  id: number
  productName: string
  quantity: number
  dueDate: string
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
  direction: 'asc' | 'desc'
}

export type OrderErrors = Partial<Record<'productName' | 'quantity' | 'dueDate', string[]>>
