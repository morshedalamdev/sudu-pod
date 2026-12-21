<script setup lang="ts">
import { ref, watch } from 'vue'
import { ArrowDown, ArrowUp, X } from '@lucide/vue'
import type { OrderFilters, OrderStatus, SortField } from '../../types/order.types'

const props = defineProps<{
  filters: OrderFilters
  disabled: boolean
}>();

const emit = defineEmits<{
  status: [value?: OrderStatus]
  dueDate: [value: string]
  sort: [field: SortField]
}>();

const statuses: OrderStatus[] = [
  'Pending',
  'In Progress',
  'Completed'
];
const selectedDate = ref(props.filters.dueDate ?? '');

watch(
  () => props.filters.dueDate,
  value => { selectedDate.value = value ?? '' }
)

function applyDate() {
  if (props.disabled) return

  if (selectedDate.value !== (props.filters.dueDate ?? '')) {
    emit('dueDate', selectedDate.value);
  }
}

function clearDate() {
  selectedDate.value = '';
  applyDate();
}
</script>

<template>
  <div class="toolbar">
    <div class="statuses" role="group" aria-label="Filter by status">
      <span class="label">Status</span>
      <button :disabled="disabled" :aria-pressed="!filters.status" @click="$emit('status')">All</button>
      <button v-for="status in statuses" :key="status" :disabled="disabled" :aria-pressed="filters.status === status"
        @click="$emit('status', status)">{{ status }}</button>
    </div>
    <div class="date">
      <form class="date" @submit.prevent="applyDate">
        <label for="filter-date" class="label">Due date</label>
        <input id="filter-date" v-model="selectedDate" type="date" :disabled="disabled" />
        <button type="submit" class="btn" :disabled="disabled">Apply</button>
        <button v-if="selectedDate || filters.dueDate" type="button" class="icon-btn" aria-label="Clear due date"
          :disabled="disabled" @click="clearDate">
          <X :size="17" aria-hidden="true" />
        </button>
      </form>
    </div>
    <div class="sort">
      <label for="sort-field" class="label">Sort by</label>
      <select id="sort-field" :value="filters.sortBy" :disabled="disabled"
        @change="$emit('sort', ($event.target as HTMLSelectElement).value as SortField)">
        <option value="status">Status</option>
        <option value="dueDate">Due date</option>
        <option value="priorityScore">Priority</option>
      </select>
      <button class="icon-btn" :disabled="disabled" @click="$emit('sort', filters.sortBy)"
        :aria-label="filters.direction === 'asc' ? 'Sort descending' : 'Sort ascending'">
        <component :is="filters.direction === 'asc' ? ArrowUp : ArrowDown" :size="18" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.toolbar,
.statuses,
.date,
.sort {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.date .btn {
  min-height: 2.125rem;
  padding: 0.4rem 0.75rem;
  font-size: 0.875rem;
}

.toolbar {
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  flex-wrap: wrap;
}

.label {
  color: var(--muted);
  font-size: 0.71875rem;
  letter-spacing: 0.08em;
  font-weight: 650;
  text-transform: uppercase;
  margin-right: 0.25rem;
}

.statuses {
  flex-wrap: wrap;
}

.statuses button,
input,
select {
  border: 1px solid var(--line);
  background: var(--surface);
  border-radius: 0.6rem;
  padding: 0.4rem 0.65rem;
  min-height: 2.125rem;
  font-size: 0.875rem;
  font-weight: 500;
  min-width: 0;
}

.statuses button {
  border-radius: 2rem;
  padding-inline: 0.875rem;
}

.statuses button:enabled:hover,
input:enabled:hover,
select:enabled:hover {
  border-color: #98b4a5;
}

.statuses button[aria-pressed='true'] {
  border-color: var(--ink);
  background: var(--ink);
  color: var(--surface);
}

.sort {
  display: none;
}

@media (max-width: 54rem) {
  .toolbar {
    padding: 1rem;
  }

  .sort {
    display: flex;
  }

  .statuses {
    width: 100%;
  }

  input,
  select {
    font-size: 1rem;
    min-height: 2.5rem;
  }

  .statuses button {
    min-height: 2.5rem;
  }
}

@media (max-width: 36rem) {
  .date {
    flex-wrap: wrap;
  }

  .date .label {
    width: 100%;
  }

  .date input {
    flex: 1;
    min-width: 0;
  }

  .date .btn {
    min-height: 2.5rem;
  }

  .toolbar {
    padding: 0.75rem;
    gap: 0.625rem;
  }

  .statuses {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .statuses .label {
    display: none;
  }

  .statuses button {
    padding-inline: 0.25rem;
  }

  .date,
  .sort {
    width: 100%;
  }

  .label {
    width: 4rem;
    flex: none;
  }

  input,
  select {
    flex: 1;
  }
}
</style>
