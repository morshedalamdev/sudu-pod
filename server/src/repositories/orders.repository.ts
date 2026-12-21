import type { Database } from 'better-sqlite3'

import type { Order, OrderListQuery, OrderPage, OrderStatus } from '../types/order.types.ts'

const columns = `id, product_name AS productName, quantity, status,
                 due_date AS dueDate, priority_score AS priorityScore`
const sortExpressions: Record<OrderListQuery['sortBy'], string> = {
    dueDate: 'due_date',
    priorityScore: 'priority_score',
    status: `CASE status
        WHEN 'Pending' THEN 1
        WHEN 'In Progress' THEN 2
        WHEN 'Completed' THEN 3
        ELSE 4 END`,
}
type Values = (string | number)[]

export class OrdersRepository {
    private readonly db: Database

    constructor(db: Database) {
        this.db = db
    }

    list(query: OrderListQuery): Omit<OrderPage, 'plantTimeZone'> {
        const { page, pageSize, status, dueDate, priorityScore, sortBy, direction } = query;
        const conditions: string[] = [];
        const values: Values = [];

        if (status) {
            conditions.push('status = ?')
            values.push(status)
        }
        if (dueDate) {
            conditions.push('due_date = ?')
            values.push(dueDate)
        }
        if (priorityScore) {
            conditions.push('priority_score = ?')
            values.push(priorityScore)
        }

        const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
        const sort = sortExpressions[sortBy];
        const order = direction === 'desc' ? 'DESC' : 'ASC';
        const offset = (page - 1) * pageSize;

        return this.db.transaction(() => {
            const count = this.db.prepare<Values, { total: number }>(
                `SELECT COUNT(*) AS total FROM orders ${where}`
            ).get(...values);

            const items = this.db.prepare<Values, Order>(`
                SELECT ${columns}
                FROM orders ${where}
                ORDER BY ${sort} ${order}, id ${order}
                LIMIT ? OFFSET ?
            `).all(...values, pageSize, offset);

            return {
                items,
                total: count!.total,
                page,
                pageSize,
            }
        })()
    }

    findById(id: number) {
        return this.db.prepare<[number], Order>(`SELECT ${columns} FROM orders WHERE id = ?`).get(id);
    }

    private record(
        actorId: number,
        action: 'order.create' | 'order.update',
        orderId: number
    ) {
        this.db.prepare(`
            INSERT INTO logs (actor_id, action, resource_type, resource_id)
            VALUES (?, ?, 'order', ?)
        `).run(actorId, action, String(orderId));
    }

    insert(
        actorId: number,
        key: string | undefined,
        prepareOrder: () => Omit<Order, 'id'>
    ) {
        return this.db.transaction(() => {
            if (key) {
                const original = this.db.prepare<[number, string], Order>(`
                    SELECT ${columns} FROM orders
                    JOIN order_creation_logs ON order_id = orders.id
                    WHERE actor_id = ? AND request_key = ?
                `).get(actorId, key);
                if (original) return { order: original, replayed: true }
            }

            const order = prepareOrder();
            const createdOrder = this.db.prepare<Values, Order>(`
                INSERT INTO orders (product_name, quantity, due_date, status, priority_score, created_by)
                VALUES (?, ?, ?, ?, ?, ?) RETURNING ${columns}
            `).get(order.productName, order.quantity, order.dueDate, order.status, order.priorityScore, actorId);

            if (!createdOrder) throw new Error('Failed to create order');
            if (key) {
                this.db.prepare(`
                    INSERT INTO order_creation_logs (actor_id, request_key, order_id) VALUES (?, ?, ?)
                `).run(actorId, key, createdOrder.id);
            }
            this.record(actorId, 'order.create', createdOrder.id);

            return { order: createdOrder, replayed: false }
        }).immediate()
    }

    updateStatus(actorId: number, orderId: number, expected: OrderStatus, next: OrderStatus) {
        return this.db.transaction(() => {
            const updatedOrder = this.db.prepare<Values, Order>(`
                UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND status = ? RETURNING ${columns}
            `).get(next, orderId, expected);

            if (updatedOrder) this.record(actorId, 'order.update', updatedOrder.id);
            return updatedOrder;
        })()
    }
}