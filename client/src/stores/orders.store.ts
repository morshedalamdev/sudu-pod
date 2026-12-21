import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { ApiError, request } from '../lib/http'
import { useAuthStore } from './auth.store'
import { persistDraft, restoreDraft, forgetDraft, type DraftOrder } from '../utils/draft'
import type { CreateOrder, Order, OrderErrors, OrderListQuery, OrderPage, OrderQuery, OrderStatus, SortField } from '../types/order.types'

export const useOrdersStore = defineStore('orders', () => {
    const auth = useAuthStore();
    const defaults = (): OrderListQuery => ({
        page: 1,
        pageSize: 10,
        sortBy: 'dueDate',
        direction: 'asc',
    });

    const empty = (): OrderPage => ({
        items: [],
        total: 0,
        page: 1,
        pageSize: 10,
        plantTimeZone: '',
    });

    const query = ref(defaults());
    const result = ref(empty());

    const loading = ref(false);
    const saving = ref(false);
    const updatingId = ref<number>();

    const error = ref('');
    const actionError = ref('');
    const createError = ref('');

    const fields = ref<OrderErrors>({});
    const draft = ref<DraftOrder | null>(null);
    const busy = computed(() =>
        auth.busy ||
        loading.value ||
        saving.value ||
        updatingId.value !== undefined
    )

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

    async function load(changes: OrderQuery = {}) {
        const user = auth.user;
        if (!user || busy.value) return;

        loading.value = true;
        error.value = '';

        query.value = { ...query.value, ...changes };

        try {
            let data = await list(query.value);
            if (auth.user !== user) return;

            const lastPage = Math.max(
                1,
                Math.ceil(data.total / data.pageSize)
            );

            if (data.page > lastPage) {
                query.value.page = lastPage;
                data = await list(query.value);
            }

            if (auth.user === user) {
                result.value = data;

                if (Object.keys(changes).length) {
                    actionError.value = '';
                }
            }
        } catch (cause) {
            if (auth.user === user) {
                error.value = cause instanceof ApiError
                    ? cause.message
                    : 'Could not load orders.'
            }
        } finally {
            if (auth.user === user) {
                loading.value = false
            }
        }
    }

    function sort(sortBy: SortField) {
        const current = query.value;
        const descending = current.sortBy === sortBy && current.direction === 'asc';

        return load({
            sortBy,
            direction: descending ? 'desc' : 'asc',
            page: 1,
        });
    }

    function setStatus(status?: OrderStatus) {
        return load({
            status,
            page: 1,
        });
    }

    function setDueDate(date: string) {
        return load({
            dueDate: date || undefined,
            page: 1,
        });
    }

    function setPage(page: number) {
        return load({ page });
    }

    function setPageSize(pageSize: number) {
        return load({
            pageSize,
            page: 1,
        });
    }

    function clearFormErrors() {
        fields.value = {}
        createError.value = ''
    }

    async function submit(input: CreateOrder) {
        if (draft.value) {
            createError.value = 'Resolve the unconfirmed order first';

            return false;
        }

        return sendDraft({
            key: crypto.randomUUID(),
            input: { ...input },
        });
    }

    async function sendDraft(pending: DraftOrder) {
        const user = auth.user;
        if (!user || busy.value) return false;

        saving.value = true;
        clearFormErrors();

        const stored = persistDraft(user.id, pending);
        let saved: Order;

        try {
            saved = await create(pending.input, pending.key);
        } catch (cause) {
            if (auth.user !== user) return false;

            if (
                cause instanceof ApiError &&
                [400, 409, 413, 415].includes(cause.status)
            ) {
                fields.value = cause.fields ?? {};
                createError.value = cause.message;

                forgetDraft(pending.key);
                draft.value = null;
            } else {
                draft.value = pending;

                createError.value = stored
                    ? 'Order unconfirmed. Retry the saved order.'
                    : 'Order unconfirmed. Retry before reloading this tab.'
            }

            return false;
        } finally {
            if (auth.user === user) {
                saving.value = false;
            }
        }

        if (auth.user !== user) return false;

        forgetDraft(pending.key);
        draft.value = null;

        await load({ page: 1 });
        return auth.user === user ? saved : false;
    }

    async function retryCreate() {
        if (!draft.value) return false;

        return sendDraft(draft.value);
    }

    function discardDraft() {
        if (busy.value || !draft.value) return;

        forgetDraft(draft.value.key);

        draft.value = null;
        clearFormErrors();
    }

    async function advance(order: Order) {
        const user = auth.user;
        if (!user || busy.value || order.status === 'Completed') return;

        updatingId.value = order.id;
        actionError.value = '';

        const nextStatus = order.status === 'Pending' ? 'In Progress' : 'Completed';
        try {
            await update(order.id, nextStatus);
        } catch (cause) {
            if (auth.user === user) {
                actionError.value = cause instanceof ApiError
                    ? cause.message
                    : 'Could not update order.';
            }
        } finally {
            if (auth.user === user) {
                updatingId.value = undefined;
            }
        }

        if (auth.user === user) {
            await load();
        }
    }

    watch(
        () => auth.user,
        (user) => {
            query.value = defaults();
            result.value = empty();

            loading.value = false;
            saving.value = false;
            updatingId.value = undefined;

            error.value = '';
            actionError.value = '';
            clearFormErrors();

            draft.value = user
                ? restoreDraft(user.id)
                : null;

            if (user) {
                void load();
            }
        },
        { immediate: true }
    )

    return {
        query,
        result,
        loading,
        saving,
        updatingId,
        busy,

        error,
        actionError,
        createError,
        fields,
        draft,

        load,
        sort,
        setStatus,
        setDueDate,
        setPage,
        setPageSize,

        submit,
        retryCreate,
        discardDraft,
        clearFormErrors,
        advance,
    }
})