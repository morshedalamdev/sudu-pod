<script setup lang="ts">
import LoadingScreen from './components/common/LoadingScreen.vue'
import LoginView from './views/auth/LoginView.vue'
import OrdersView from './views/orders/OrdersView.vue'

import { useAuthStore } from './stores/auth.store'

const auth = useAuthStore()

void auth.restore()
</script>

<template>
  <LoadingScreen v-if="auth.initializing" label="Restoring session…" />
  <LoginView v-else-if="!auth.user" />
  <OrdersView v-else />
</template>