import { defineStore } from 'pinia'

import { request } from '../lib/http'
import { useAuthStore } from './auth.store'

import type { CreateOrder, Order, OrderPage, OrderQuery, OrderStatus } from '../types/order.types'

export const useOrdersStore = defineStore('orders', () => {
    const auth = useAuthStore()

    function list(query: OrderQuery = {}): Promise<OrderPage> {
        const params = { ...query };

        return auth.authorized(token =>
            request<OrderPage>('/orders', {
                params,
                token,
            })
        );
    }

    function create(input: CreateOrder, key: string): Promise<Order> {
        const body = { ...input };

        return auth.authorized(token =>
            request<Order>('/orders', {
                method: 'POST',
                body,
                token,
                key,
            })
        );
    }

    function update(id: number, status: OrderStatus): Promise<Order> {
        return auth.authorized(token =>
            request<Order>(`/orders/${id}`, {
                method: 'PATCH',
                body: { status },
                token,
            })
        );
    }

    return {
        list,
        create,
        update,
    }
})