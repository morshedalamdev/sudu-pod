<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { LogOut, Plus, UserRound } from '@lucide/vue'
import CreateOrderDialog from '../../components/orders/CreateOrderDialog.vue'
import FilterBar from '../../components/orders/OrderFilters.vue'
import OrderList from '../../components/orders/OrderList.vue'
import OrderPagination from '../../components/orders/OrderPagination.vue'
import LoadingScreen from '../../components/common/LoadingScreen.vue'
import type { Order, OrderErrors, OrderFilters, OrderPage, OrderStatus, SortField } from '../../types/order.types.js'

const props = defineProps<{
  username: string
  orders: OrderPage
  filters: OrderFilters
  loading?: boolean
  blockingLabel?: string
  error?: string
  actionError?: string
  updatingId?: number
  saving?: boolean
  createError?: string
  fields?: OrderErrors
  minimumDueDate?: string
}>()
defineEmits<{
  logout: []
  status: [value?: OrderStatus]
  dueDate: [value: string]
  sort: [field: SortField]
  action: [order: Order]
  retry: []
  page: [value: number]
  pageSize: [value: number]
  create: [form: FormData]
  close: []
}>()

const dialog = useTemplateRef('dialog')
const trigger = useTemplateRef('trigger')
const busy = computed(() => !!(props.loading || props.blockingLabel || props.saving || props.updatingId != null))

function openDialog() {
  trigger.value?.focus()
  dialog.value?.open()
}

defineExpose({ openDialog, closeDialog: () => dialog.value?.close() })
</script>

<template>
  <div :inert="!!blockingLabel">
    <a class="skip" href="#orders">Skip to orders</a>
    <header class="topbar">
      <div class="wrap">
        <img src="../../assets/logo.png" alt="SuDu AI" width="116" />
        <div class="account">
          <span class="avatar">
            <UserRound :size="17" aria-hidden="true" />
          </span>
          <span class="username">{{ username }}</span>
          <button :disabled="busy" aria-label="Sign out" @click="$emit('logout')">
            <LogOut :size="17" aria-hidden="true" /><span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
    <main id="orders" tabindex="-1" class="wrap">
      <div class="heading">
        <h1>Production orders</h1>
        <button ref="trigger" class="btn btn-primary" :disabled="busy" aria-haspopup="dialog" @click="openDialog">
          <Plus :size="19" aria-hidden="true" />New order
        </button>
      </div>
      <slot />
      <p v-if="actionError" role="alert" class="form-error">{{ actionError }}</p>
      <div class="panel">
        <FilterBar :filters="filters" :disabled="busy" @status="$emit('status', $event)"
          @due-date="$emit('dueDate', $event)" @sort="$emit('sort', $event)" />
        <p class="sr-only" role="status">{{ loading ? 'Loading orders…' : updatingId != null ? 'Updating order…' : '' }}
        </p>
        <OrderList :orders="orders.items" :filters="filters" :disabled="busy" :error="error" :loading="loading"
          :updating-id="updatingId" @sort="$emit('sort', $event)" @action="$emit('action', $event)"
          @retry="$emit('retry')" />
        <OrderPagination v-if="!error && orders.total > 0" :page="orders.page" :page-size="orders.pageSize"
          :total="orders.total" :disabled="busy" @page="$emit('page', $event)" @page-size="$emit('pageSize', $event)" />
      </div>
    </main>
    <CreateOrderDialog ref="dialog" :busy="saving || !!blockingLabel" :blocking-label="blockingLabel"
      :error="createError" :fields="fields" :minimum-due-date="minimumDueDate" @submit="$emit('create', $event)"
      @close="$emit('close')">
      <slot name="dialog" />
    </CreateOrderDialog>
  </div>
  <LoadingScreen v-if="blockingLabel" :label="blockingLabel" />
</template>

<style scoped>
.skip {
  position: absolute;
  left: 1rem;
  top: 1rem;
  transform: translateY(-200%);
  background: var(--surface);
  color: var(--ink);
  padding: 0.5rem;
}

.skip:focus {
  transform: none;
}

.wrap {
  width: min(72rem, 100% - clamp(1.5rem, 8vw, 7rem));
  margin: 0 auto;
}

.topbar {
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.topbar .wrap,
.heading,
.account,
.account button,
.avatar {
  display: flex;
  align-items: center;
}

.topbar .wrap,
.heading {
  justify-content: space-between;
  gap: 1rem;
}

.topbar .wrap {
  min-height: 4.5rem;
}

.account {
  gap: 0.625rem;
  min-width: 0;
  font-size: 0.9375rem;
  font-weight: 550;
}

.avatar {
  justify-content: center;
  width: 2.125rem;
  height: 2.125rem;
  flex: none;
  border-radius: 50%;
  background: var(--mint);
  color: var(--ink);
}

.username {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 16rem;
}

.account button {
  color: var(--muted);
  font-size: 0.875rem;
  gap: 0.5rem;
  min-height: 2.75rem;
  white-space: nowrap;
}

.account button::before {
  content: '';
  height: 1.25rem;
  border-left: 1px solid var(--line);
  margin-inline: 0.625rem;
}

.account button:hover {
  color: var(--ink);
}

main.wrap {
  padding-block: clamp(1.5rem, 4.25vw, 3.5rem);
  outline: none;
}

.heading {
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

h1 {
  font-size: clamp(1.625rem, 3vw, 2.125rem);
  letter-spacing: -0.045em;
  font-weight: 670;
  line-height: 1.2;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 1.125rem;
  box-shadow: var(--shadow);
}

.form-error {
  margin-bottom: 1rem;
}

@media (max-width: 36rem) {
  .topbar .wrap {
    min-height: 4rem;
  }

  .topbar img {
    width: 6rem;
  }

  .account button span,
  .account button::before {
    display: none;
  }

  .account button {
    justify-content: center;
    width: 2.75rem;
    flex: none;
  }

  .account {
    gap: 0.375rem;
    font-size: 0.875rem;
  }

  .heading {
    margin-bottom: 1rem;
    gap: 0.75rem;
  }
}

@media (max-width: 24rem) {
  .heading button {
    width: 100%;
  }
}
</style>
