<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'

const props = defineProps<{ page: number, pageSize: number, total: number, disabled: boolean }>()
defineEmits<{ page: [page: number], pageSize: [size: number] }>()

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const offset = computed(() => (props.page - 1) * props.pageSize)
</script>

<template>
  <nav aria-label="Order pagination">
    <span aria-live="polite">
      <template v-if="total > offset">{{ offset + 1 }}–{{ Math.min(offset + pageSize, total) }} of </template>
      {{ total }} {{ total === 1 ? 'order' : 'orders' }}
    </span>
    <label>
      Rows
      <select
        :disabled="disabled" :value="pageSize" aria-label="Rows per page"
        @change="$emit('pageSize', Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="size in [10, 25, 50, 100]" :key="size">{{ size }}</option>
      </select>
    </label>
    <div>
      <button class="icon-btn" :disabled="disabled || page <= 1" aria-label="Previous page" @click="$emit('page', page - 1)">
        <ChevronLeft :size="17" aria-hidden="true" />
      </button>
      <span aria-current="page"> {{ page }} / {{ pages }} </span>
      <button class="icon-btn" :disabled="disabled || page >= pages" aria-label="Next page" @click="$emit('page', page + 1)">
        <ChevronRight :size="17" aria-hidden="true" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
nav, label, div { display: flex; align-items: center; gap: 0.5rem; }
nav {
  border-top: 1px solid var(--line);
  padding: 0.6875rem 0.75rem 0.6875rem 1.25rem;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
  gap: 1rem;
  flex-wrap: wrap;
}
nav > span { margin-right: auto; }
select {
  color: var(--text);
  background: var(--wash);
  border: 1px solid var(--line);
  border-radius: 0.5rem;
  min-height: 2rem;
  padding: 0.125rem 0.375rem;
}
div { color: var(--text); }
@media (max-width: 36rem) {
  nav { padding: 0.75rem; justify-content: space-between; gap: 0.5rem; }
  nav > span { width: 100%; }
  select { min-height: 2.5rem; font-size: 1rem; }
  div { gap: 0.125rem; }
}
</style>
