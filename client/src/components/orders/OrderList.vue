<script setup lang="ts">
import {
  ArrowDown, ArrowUp, ArrowUpDown, Check, LoaderCircle,
  PackageOpen, Play, RotateCw, TriangleAlert,
} from '@lucide/vue'
import type { Order, OrderFilters, SortField } from '../../types/order.types'

defineProps<{
  orders: Order[]
  filters: OrderFilters
  disabled: boolean
  loading?: boolean
  error?: string
  updatingId?: number
}>()
defineEmits<{ sort: [field: SortField], action: [order: Order], retry: [] }>()

const sortable = [
  { field: 'status', label: 'Status' },
  { field: 'dueDate', label: 'Due date' },
  { field: 'priorityScore', label: 'Priority' },
] as const
const date = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})
</script>

<template>
  <table role="table" aria-label="Production orders" :aria-busy="loading">
    <thead role="rowgroup">
      <tr role="row">
        <th scope="col" class="id">Order ID</th>
        <th scope="col">Product name</th>
        <th scope="col" class="qty">Quantity</th>
        <th v-for="{ field, label } in sortable" :key="field" scope="col" :class="field"
          :aria-sort="filters.sortBy === field ? (filters.direction === 'asc' ? 'ascending' : 'descending') : undefined">
          <button :disabled="disabled" @click="$emit('sort', field)">
            {{ label }}
            <ArrowUpDown v-if="filters.sortBy !== field" aria-hidden="true" :size="14" />
            <component v-else :is="filters.direction === 'asc' ? ArrowUp : ArrowDown" aria-hidden="true" :size="15" />
          </button>
        </th>
        <th scope="col" class="actions">Action</th>
      </tr>
    </thead>
    <tbody v-if="loading" aria-hidden="true">
      <tr v-for="n in 8" :key="n" class="skeleton">
        <td v-for="column in 7" :key="column"><span /></td>
      </tr>
    </tbody>
    <tbody v-else-if="error || !orders.length">
      <tr>
        <td colspan="7">
          <div v-if="error" class="message" role="alert">
            <TriangleAlert :size="24" aria-hidden="true" />
            <strong>Couldn’t load orders</strong>
            <p>{{ error }}</p>
            <button class="btn" :disabled="disabled" @click="$emit('retry')">
              <RotateCw :size="15" aria-hidden="true" />Retry
            </button>
          </div>
          <div v-else class="message" role="status">
            <PackageOpen :size="28" aria-hidden="true" />
            <strong>{{ filters.status || filters.dueDate ? 'No matching orders' : 'No orders yet' }}</strong>
            <p>
              {{
                filters.status || filters.dueDate
                  ? 'Try a different status or due date.'
                  : 'Create an order to start your production queue.'
              }}
            </p>
          </div>
        </td>
      </tr>
    </tbody>
    <tbody v-else role="rowgroup">
      <tr v-for="order in orders" :key="order.id" class="order" role="row">
        <th scope="row" class="id" role="rowheader"><span class="mobile-label sr-only">Order ID </span>PO-{{ order.id }}
        </th>
        <td class="product" role="cell"><span class="mobile-label sr-only">Product name </span>{{ order.productName }}
        </td>
        <td class="qty" role="cell"><span class="mobile-label">Quantity</span>{{ order.quantity }}</td>
        <td class="status" role="cell">
          <span class="mobile-label sr-only">Status </span>
          <span class="stage" :data-status="order.status">{{ order.status }}</span>
        </td>
        <td class="dueDate" role="cell">
          <span class="mobile-label">Due date</span>
          <time :datetime="order.dueDate">{{ date.format(new Date(order.dueDate)) }}</time>
        </td>
        <td class="priorityScore" role="cell">
          <span class="mobile-label">Priority</span>
          <span class="score">
            {{ order.priorityScore }}
            <span class="track" aria-hidden="true"><span :style="{ width: order.priorityScore + '%' }" /></span>
          </span>
        </td>
        <td class="actions" role="cell">
          <span v-if="order.status === 'Completed'" class="done">
            <span aria-hidden="true">—</span><span class="sr-only">No further actions</span>
          </span>
          <button v-else class="step" :disabled="disabled || updatingId === order.id"
            :aria-busy="updatingId === order.id" @click="$emit('action', order)">
            <LoaderCircle v-if="updatingId === order.id" class="spinning" :size="15" aria-hidden="true" />
            <component v-else :is="order.status === 'Pending' ? Play : Check" :size="14" aria-hidden="true" />
            {{ order.status === 'Pending' ? 'Start' : 'Complete' }}
            <span class="sr-only">order PO-{{ order.id }}</span>
          </button>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}

th,
td {
  text-align: left;
  padding: 0.625rem 0.5rem;
  overflow-wrap: anywhere;
}

tr {
  border-top: 1px solid #e9edea;
}

th:first-child,
td:first-child {
  padding-left: 1.25rem;
}

th:last-child,
td:last-child {
  padding-right: 1.25rem;
}

thead {
  color: var(--muted);
  background: #f8faf9;
  font-size: 0.8125rem;
}

thead th {
  padding-block: 0.25rem;
  font-weight: 550;
}

thead button {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 2.25rem;
}

thead button:enabled:hover,
th[aria-sort] {
  color: var(--ink);
}

.id {
  width: 12%;
}

.qty {
  width: 10%;
}

.status {
  width: 15%;
}

.dueDate {
  width: 15%;
}

.priorityScore {
  width: 13%;
}

.actions {
  width: 8.5rem;
  text-align: right;
}

.order:hover {
  background: #f8fcfa;
}

.order .id {
  font-size: 0.8125rem;
  color: #4e5c54;
  font-weight: 500;
}

.product {
  font-weight: 570;
}

.stage,
.score,
.step {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.stage {
  font-size: 0.875rem;
}

.stage::before {
  content: '';
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: #e7a21c;
}

.stage[data-status="In Progress"]::before {
  background: #377eeb;
}

.stage[data-status="Completed"]::before {
  background: #13aa74;
}

.score {
  font-weight: 550;
  font-size: 0.875rem;
}

.track {
  width: 3.25rem;
  height: 0.3rem;
  background: #e6ede9;
  border-radius: 1rem;
  overflow: hidden;
}

.track span {
  display: block;
  height: 100%;
  background: #17b882;
  border-radius: inherit;
}

.step {
  padding: 0.375rem 0.625rem;
  justify-content: center;
  gap: 0.375rem;
  font-weight: 550;
  font-size: 0.8125rem;
  color: var(--ink);
  border: 1px solid #d7dfda;
  border-radius: 0.5rem;
  background: white;
  min-width: 6.2rem;
}

.step:enabled:hover {
  background: var(--mint);
  border-color: #6bc8a7;
}

.done {
  color: var(--muted);
  padding-right: 2.625rem;
  display: inline-block;
  padding-block: 0.375rem;
}

.mobile-label {
  display: none;
}

.message {
  display: grid;
  justify-items: center;
  align-content: center;
  min-height: 16rem;
  padding: 1rem;
  gap: 0.25rem;
  text-align: center;
  color: var(--muted);
}

.message strong {
  font-weight: 600;
  color: var(--text);
  font-size: 1rem;
  margin-top: 0.5rem;
}

.message .btn {
  margin-top: 0.75rem;
}

.skeleton span {
  display: block;
  margin-block: 0.65rem;
  height: 0.75rem;
  width: 70%;
  border-radius: 2rem;
  background: linear-gradient(105deg, #e7ece9 32%, #f7faf8 50%, #e7ece9 68%) 100% 0 / 280% 100%;
  animation: shimmer 1.6s ease infinite;
}

.skeleton:nth-child(odd) td:nth-child(even) span,
.skeleton:nth-child(even) td:nth-child(odd) span {
  width: 45%;
}

@keyframes shimmer {
  to {
    background-position: -50% 0;
  }
}

@media (max-width: 54rem) {

  table,
  tbody,
  tr,
  td {
    display: block;
  }

  thead {
    display: none;
  }

  .order,
  .skeleton {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1fr) 6.5rem;
    padding: 1rem;
    align-items: center;
    gap: 0.5rem 1rem;
  }

  .order :is(th, td),
  .skeleton td {
    padding: 0;
    width: auto;
  }

  .order .id {
    grid-column: 1 / -2;
  }

  .product {
    grid-column: 1 / -1;
    font-size: 1.0625rem;
  }

  .status {
    grid-row: 1;
    grid-column: -2;
    text-align: right;
  }

  .mobile-label {
    display: block;
    font-size: 0.75rem;
    color: var(--muted);
    margin-bottom: 0.1875rem;
  }

  .order .actions {
    grid-column: -2;
  }

  .step {
    min-height: 2.5rem;
  }

  .actions:has(.done) {
    display: none;
  }

  .skeleton td:nth-child(2) {
    grid-column: span 2;
  }
}

@media (max-width: 36rem) {

  .order,
  .skeleton {
    padding: 0.875rem;
    grid-template-columns: minmax(0, 1fr) 6.5rem;
    gap: 0.75rem 0.375rem;
  }

  .qty {
    grid-row: 3;
    grid-column: 2;
  }

  .dueDate {
    grid-row: 3;
    grid-column: 1;
  }

  .track {
    width: 2.25rem;
  }

  .step {
    min-width: 6.5rem;
  }

  .skeleton td:nth-child(2) {
    grid-column: auto;
  }
}
</style>
