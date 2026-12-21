<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import LoadingScreen from './components/common/LoadingScreen.vue'
import LoginView from './views/auth/LoginView.vue'

// Development fixtures are removed from the production build.
const Preview = import.meta.env.DEV
  ? defineAsyncComponent({
      loader: () => import('./preview/UiPreview.vue'),
      loadingComponent: LoadingScreen,
      delay: 0,
    })
  : null
</script>

<template>
  <Preview v-if="Preview" />
  <LoginView v-else />
</template>
