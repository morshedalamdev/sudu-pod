<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { ArrowUpRight } from '@lucide/vue'
import LoginView from '../views/auth/LoginView.vue'
import OrdersView from '../views/orders/OrdersView.vue'
import { examplePage } from './orders'

const screen = new URLSearchParams(window.location.search).get('preview') ?? 'login'
const login = ['login', 'login-error', 'signing-in'].includes(screen)
const empty = ['empty', 'no-results'].includes(screen)
const invalid = screen === 'form-error'
const dashboard = useTemplateRef('dashboard')
const notice = ref('')
const dialogNotice = ref('')

onMounted(() => {
  document.title = login ? 'Sign in · SuDu AI' : 'Production orders · SuDu AI'
  if (['create', 'form-error', 'saving'].includes(screen)) dashboard.value?.openDialog()
})

// Acknowledge emitted events without authenticating, fetching or changing any order.
function preview(action: string) {
  notice.value = `Preview only. ${action} is not connected yet.`
}
</script>

<template>
  <LoginView
    v-if="login" :busy="screen === 'signing-in'"
    :error="screen === 'login-error' ? 'Invalid username or password.' : undefined"
    @submit="preview('Sign-in')"
  >
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <a v-if="screen !== 'signing-in'" href="?preview=orders" class="preview-link">
      Preview dashboard <ArrowUpRight :size="15" aria-hidden="true" />
    </a>
  </LoginView>
  <OrdersView
    v-else ref="dashboard" username="Manager"
    :orders="empty ? { ...examplePage, items: [], total: 0 } : examplePage"
    :filters="{
      sortBy: 'dueDate', direction: 'asc',
      status: screen === 'no-results' ? 'Pending' : undefined,
      dueDate: screen === 'no-results' ? '2027-01-10' : undefined,
    }"
    :loading="screen === 'loading'"
    :blocking-label="screen === 'initial' ? 'Loading production orders…' : undefined"
    :updating-id="screen === 'updating' ? 1024 : undefined"
    :error="screen === 'error' ? 'The order service timed out.' : undefined"
    :saving="screen === 'saving'"
    :fields="invalid ? {
      productName: ['Enter a product name with at least two characters.'],
      quantity: ['Enter a quantity greater than zero.'],
      dueDate: ['Choose a due date after today.'],
    } : undefined"
    @logout="preview('Sign-out')"
    @action="preview('Updating orders')"
    @retry="preview('Retry')"
    @status="preview('Filtering')"
    @due-date="preview('Date filtering')"
    @sort="preview('Sorting')"
    @page="preview('Pagination')"
    @page-size="preview('Changing the page size')"
    @create="dialogNotice = 'Preview only. No order was saved.'"
    @close="dialogNotice = ''"
  >
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <template #dialog>
      <p v-if="dialogNotice" class="notice" role="status">{{ dialogNotice }}</p>
    </template>
  </OrdersView>
</template>

<style scoped>
.preview-link {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem;
  margin-top: 1rem;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
}
.preview-link:hover { text-decoration: underline; color: var(--ink); }
.notice {
  background: var(--mint);
  color: var(--ink);
  font-size: 0.875rem;
  padding: 0.75rem;
  margin-block: 0.5rem;
  border-radius: 0.75rem;
}
</style>
