import { OrderError } from '../utils/api-error.ts'
import type { OrdersRepository } from '../repositories/orders.repository.ts'
import { newOrderDateSchema } from '../schemas/orders.schema.ts'
import type { CreateOrder, Order, OrderListQuery, OrderPage, OrderStatus } from '../types/order.types.ts'
import { priorityScore } from './priority.service.ts'

const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
    'Pending': 'In Progress',
    'In Progress': 'Completed',
}

export class OrdersService {
    private readonly repository: OrdersRepository

    constructor(repository: OrdersRepository) {
        this.repository = repository
    }

    async list(query: OrderListQuery): Promise<OrderPage> {
        return {
            ...this.repository.list(query),
            plantTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }
    }

    async create(actorId: number, input: CreateOrder, key?: string): Promise<Order> {
        const { order, replayed } = this.repository.insert(actorId, key, () => {
            newOrderDateSchema.parse(input)
            return { ...input, status: 'Pending', priorityScore: priorityScore(input) }
        });

        if (!replayed) return order;
        if (order.productName !== input.productName || order.quantity !== input.quantity || order.dueDate !== input.dueDate) {
            throw new OrderError(409, 'This request key was already used for a different order.');
        }

        return { ...order, status: 'Pending' }
    }

    async updateStatus(actorId: number, orderId: number, status: OrderStatus): Promise<Order> {
        const current = this.repository.findById(orderId)
        if (!current) throw new OrderError(404, 'Order not found.')

        if (nextStatus[current.status] !== status) {
            throw new OrderError(409, `Cannot change order status from ${current.status} to ${status}.`);
        }

        const updated = this.repository.updateStatus(actorId, orderId, current.status, status)
        if (!updated) throw new OrderError(409, 'The order changed. Refresh the list and try again.')
        return updated
    }
}