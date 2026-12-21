<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { LogOut, Plus, UserRound } from '@lucide/vue'

import CreateOrderDialog from '../../components/orders/CreateOrderDialog.vue'
import FilterBar from '../../components/orders/OrderFilters.vue'
import OrderList from '../../components/orders/OrderList.vue'
import OrderPagination from '../../components/orders/OrderPagination.vue'
import LoadingScreen from '../../components/common/LoadingScreen.vue'
import type { CreateOrder } from '../../types/order.types'
import { useAuthStore } from '../../stores/auth.store.js'
import { useOrdersStore } from '../../stores/orders.store.js'

const auth = useAuthStore();
const orders = useOrdersStore();
const successMessage = ref('')
const dialog = useTemplateRef('dialog');
const trigger = useTemplateRef('trigger');
const retryButton = useTemplateRef('retryButton');
const blockingLabel = computed(() => {
  if (auth.busy) return 'Signing out…'
  if (orders.loading) return 'Loading orders…'
});

function openDialog() {
  successMessage.value = '';
  trigger.value?.focus();
  dialog.value?.open();
}

async function createOrder(input: CreateOrder) {
  if (orders.busy || orders.draft) return;
  const saved = await orders.submit(input);

  if (saved || orders.draft) {
    await nextTick();
    dialog.value?.close();
  }

  if (saved) {
    successMessage.value = `Order PO-${saved.id} created successfully.`
  }
}

function onClose() {
  if (orders.draft) {
    retryButton.value?.focus();
  } else {
    orders.clearFormErrors();
  }
}

async function resolveDraft(action: 'retry' | 'discard') {
  if (orders.busy || !orders.draft) return;

  if (action === 'discard') {
    orders.discardDraft();
  } else {
    const saved = await orders.retryCreate()

    if (saved) {
      successMessage.value = `Order PO-${saved.id} confirmed successfully.`
    }

    if (!orders.draft && orders.createError) {
      orders.actionError =
        Object.values(orders.fields).flat().join(' ') ||
        orders.createError

      orders.clearFormErrors();
    }
  }

  await nextTick();

  if (orders.draft) {
    retryButton.value?.focus();
  } else {
    trigger.value?.focus();
  }
}
</script>

<template>
  <div :inert="!!blockingLabel">
    <a class="skip" href="#orders">
      Skip to orders
    </a>

    <header class="topbar">
      <div class="wrap">
        <img src="../../assets/logo.png" alt="SuDu AI" width="116" />

        <div class="account">
          <span class="avatar">
            <UserRound :size="17" aria-hidden="true" />
          </span>

          <span class="username">
            {{ auth.user?.username }}
          </span>

          <button :disabled="orders.busy" aria-label="Sign out" @click="auth.logout()">
            <LogOut :size="17" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>

    <main id="orders" tabindex="-1" class="wrap">
      <div class="heading">
        <h1>Production orders</h1>

        <button ref="trigger" class="btn btn-primary" :disabled="orders.busy || !!orders.draft" aria-haspopup="dialog"
          @click="openDialog">
          <Plus :size="19" aria-hidden="true" />
          New order
        </button>
      </div>

      <p v-if="auth.error" class="form-error" role="alert">
        {{ auth.error }}
      </p>

      <p role="status" aria-live="polite" class="success-message">
        {{ successMessage }}
      </p>

      <section v-if="orders.draft" class="draft">
        <p role="status">
          {{
            orders.createError ||
            'Order unconfirmed. Retry the saved order.'
          }}
        </p>

        <p>
          {{ orders.draft.input.productName }}
          · Qty {{ orders.draft.input.quantity }}
          · Due {{ orders.draft.input.dueDate }}
        </p>

        <p>
          Discard clears the saved retry.
          The order may already exist.
        </p>

        <button ref="retryButton" class="btn btn-primary" :disabled="orders.busy" @click="resolveDraft('retry')">
          {{ orders.saving ? 'Retrying…' : 'Retry saved order' }}
        </button>

        <button class="btn" :disabled="orders.busy" @click="resolveDraft('discard')">
          Discard
        </button>
      </section>

      <p v-if="orders.actionError" role="alert" class="form-error">
        {{ orders.actionError }}
      </p>

      <div class="panel">
        <FilterBar :filters="orders.query" :disabled="orders.busy" @status="orders.setStatus"
          @due-date="orders.setDueDate" @sort="orders.sort" />

        <p class="sr-only" role="status">
          {{
            orders.loading
              ? 'Loading orders…'
              : orders.updatingId != null
                ? 'Updating order…'
                : ''
          }}
        </p>

        <OrderList :orders="orders.result.items" :filters="orders.query" :disabled="orders.busy" :error="orders.error"
          :loading="orders.loading" :updating-id="orders.updatingId" @sort="orders.sort" @action="orders.advance"
          @retry="orders.load()" />

        <OrderPagination v-if="!orders.error && orders.result.total > 0" :page="orders.result.page"
          :page-size="orders.result.pageSize" :total="orders.result.total" :disabled="orders.busy"
          @page="orders.setPage" @page-size="orders.setPageSize" />
      </div>
    </main>

    <CreateOrderDialog ref="dialog" :busy="orders.busy" :blocking-label="blockingLabel" :error="orders.createError"
      :server-fields="orders.fields" :plant-time-zone="orders.result.plantTimeZone" @submit="createOrder"
      @close="onClose" />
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

.draft {
  background: var(--mint);
  padding: 1rem;
  margin-bottom: 1rem;
  border-radius: 0.75rem;
  overflow-wrap: anywhere;
}

.draft button {
  margin: 0.75rem 0.5rem 0 0;
}

.success-message:not(:empty) {
  background: var(--mint);
  color: var(--ink);
  border: 1px solid var(--accent);
  border-radius: 0.75rem;
  padding: 0.875rem 1rem;
  margin-bottom: 1rem;
  font-size: 0.9375rem;
  font-weight: 550;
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
