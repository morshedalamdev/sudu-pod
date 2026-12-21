<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue'
defineProps<{ label?: string }>()
</script>

<template>
  <div class="loading-screen" role="status">
    <LoaderCircle class="spinning" :size="26" aria-hidden="true" />
    {{ label ?? 'Loading…' }}
  </div>
</template>

<style scoped>
:global(body:has(.loading-screen)) { overflow: hidden; }
.loading-screen {
  position: fixed;
  inset: 0;
  z-index: 10;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.75rem;
  font-weight: 600;
  color: var(--ink);
  background: #fffbf5eb;
  backdrop-filter: blur(4px);
}
</style>
