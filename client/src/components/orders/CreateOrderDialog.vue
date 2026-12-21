<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { LoaderCircle, Plus, X } from '@lucide/vue'

import type { CreateOrder, OrderErrors } from '../../types/order.types'

const props = defineProps<{
  busy?: boolean
  blockingLabel?: string
  error?: string
  serverFields?: OrderErrors
  plantTimeZone?: string
}>();
const emit = defineEmits<{
  submit: [input: CreateOrder]
  close: []
}>();

const dialog = useTemplateRef('dialog');
const form = useTemplateRef('form');
const quantity = useTemplateRef('quantity');
const minDueDate = ref<string>();
const localErrors = ref<OrderErrors | null>(null);

const fields = computed(() => localErrors.value ?? props.serverFields);

function tomorrow() {
  const timeZone = props.plantTimeZone;
  if (!timeZone) return undefined;

  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
  }).format(new Date());
  const date = new Date(today + 'T00:00:00Z');

  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function open() {
  if (dialog.value?.open) return;

  localErrors.value = null;
  minDueDate.value = tomorrow();

  form.value?.reset();
  quantity.value?.setCustomValidity('');
  dialog.value?.showModal();
}

function close() {
  dialog.value?.close();
}

function submit() {
  if (!form.value || props.busy) return;

  const data = new FormData(form.value)

  const productName = String(data.get('productName') ?? '').trim();
  const quantity = Number(data.get('quantity'));
  const dueDate = String(data.get('dueDate') ?? '');
  const min = tomorrow();
  minDueDate.value = min;
  const errors: OrderErrors = {}

  if ([...productName].length < 2) {
    errors.productName = ['Enter at least 2 characters.'];
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    errors.quantity = ['Enter a positive number.'];
  }
  if (!dueDate || (min && dueDate < min)) {
    errors.dueDate = ['Choose a date after today.'];
  }

  if (Object.keys(errors).length) {
    localErrors.value = errors;
    return;
  }

  localErrors.value = null;
  emit('submit', { productName, quantity, dueDate });
}


function describeQuantityRange() {
  const input = quantity.value;

  input?.setCustomValidity(
    input.validity.rangeUnderflow
      ? 'Enter a quantity greater than zero.'
      : ''
  )
}

defineExpose({ open, close })
</script>

<template>
  <dialog ref="dialog" aria-labelledby="create-title" aria-describedby="create-hint"
    @cancel="busy && $event.preventDefault()" @close="emit('close')">
    <form ref="form" :aria-busy="busy" @submit.prevent="submit">
      <header>
        <div>
          <h2 id="create-title">New production order</h2>
          <p id="create-hint" role="status">{{ blockingLabel || 'New orders start as Pending.' }}</p>
        </div>
        <button class="icon-btn" type="button" :disabled="busy" aria-label="Close dialog" @click="close">
          <X :size="20" aria-hidden="true" />
        </button>
      </header>
      <div class="field">
        <label for="product-name">Product name</label>
        <input id="product-name" name="productName" placeholder="Enter product name" required minlength="2" autofocus
          :disabled="busy" :aria-invalid="!!fields?.productName"
          :aria-describedby="fields?.productName ? 'name-error' : undefined" />
        <p v-if="fields?.productName" id="name-error" class="field-error" role="alert">
          {{ fields.productName.join(' ') }}
        </p>
      </div>
      <div class="details">
        <div class="field">
          <label for="quantity">Quantity</label>
          <input ref="quantity" id="quantity" name="quantity" type="number" inputmode="decimal" required
            :min="Number.MIN_VALUE" step="any" placeholder="e.g. 100" :disabled="busy" @input="describeQuantityRange"
            :aria-invalid="!!fields?.quantity" :aria-describedby="fields?.quantity ? 'quantity-error' : undefined" />
          <p v-if="fields?.quantity" id="quantity-error" class="field-error" role="alert">
            {{ fields.quantity.join(' ') }}
          </p>
        </div>
        <div class="field">
          <label for="due-date">Due date</label>
          <input id="due-date" name="dueDate" type="date" required :min="minDueDate" :disabled="busy"
            :aria-invalid="!!fields?.dueDate" aria-describedby="due-hint" />
          <p id="due-hint" :class="fields?.dueDate ? 'field-error' : 'field-note'" aria-live="polite">
            {{ fields?.dueDate?.join(' ') || 'Choose a date after today.' }}
          </p>
        </div>
      </div>
      <p v-if="error && !localErrors" class="form-error" role="alert">
        {{ error }}
      </p>
      <footer>
        <button class="btn" type="button" :disabled="busy" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy">
          <LoaderCircle v-if="busy" :size="18" class="spinning" aria-hidden="true" />
          <Plus v-else :size="18" aria-hidden="true" />
          {{ busy && !blockingLabel ? 'Creating…' : 'Create order' }}
        </button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
:global(body:has(dialog[open])) {
  overflow: hidden;
}

dialog {
  width: min(31rem, 100% - 1.5rem);
  max-width: none;
  max-height: calc(100dvh - 1.5rem);
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 0;
  border-radius: 1.25rem;
  box-shadow: 0 22px 75px #04231035;
  overscroll-behavior: contain;
}

dialog::backdrop {
  background: #0a201957;
  backdrop-filter: blur(3px);
}

form {
  display: grid;
  gap: 1.25rem;
  padding: clamp(1rem, 5vw, 1.875rem);
}

header,
footer {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
}

header {
  justify-content: space-between;
}

header button {
  margin-top: -0.375rem;
  flex: none;
}

h2 {
  font-size: 1.5rem;
  letter-spacing: -0.04em;
  line-height: 1.2;
}

header p {
  margin-top: 0.4rem;
  color: var(--muted);
  font-size: 0.9375rem;
}

.details {
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 1rem;
}

footer {
  justify-content: flex-end;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
}

@media (max-width: 29rem) {
  .details {
    grid-template-columns: minmax(0, 1fr);
  }

  h2 {
    font-size: 1.25rem;
  }

  form {
    gap: 1rem;
    grid-template-columns: minmax(0, 1fr);
  }

  footer .btn {
    padding-inline: 0.75rem;
  }

  footer .btn-primary {
    flex: auto;
  }
}
</style>
