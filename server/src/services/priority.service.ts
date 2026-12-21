import { daysUntil } from '../schemas/orders.schema.ts'
import type { CreateOrder } from '../types/order.types.ts'

export function priorityScore({ dueDate, quantity }: CreateOrder) {
    const days = Math.max(1, daysUntil(dueDate));
    const urgency = 60 * 14 / (13 + days);
    const volume = 40 * (quantity / (quantity + 100));

    return Math.round(urgency + volume);
}