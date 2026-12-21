<script setup lang="ts">
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { CalendarDays, CircleCheck, Eye, EyeOff, Layers3, LoaderCircle, ArrowRight } from '@lucide/vue'

import { useAuthStore } from '../../stores/auth.store'

const auth = useAuthStore();
const { busy, error } = storeToRefs(auth);
const reveal = ref(false);
const fields = ref<{
  username?: string[]
  password?: string[]
}>({});

function submit(event: Event) {
  const form = new FormData(event.currentTarget as HTMLFormElement);
  const username = String(form.get('username') ?? '').trim();
  const password = String(form.get('password') ?? '');

  fields.value = {};
  auth.error = '';

  if (!username) {
    fields.value.username = ['Enter your username.'];
  }

  if (!password.trim()) {
    fields.value.password = ['Enter your password.'];
  }

  if (Object.keys(fields.value).length) return;

  void auth.login({ username, password });
}
</script>

<template>
  <main class="login">
    <div class="login-panel">
      <aside class="artwork" aria-label="SuDu AI">
        <img src="../../assets/logo.png" width="134" alt="SuDu AI" />
        <div class="intro">
          <h2>Production orders</h2>
          <ul>
            <li>
              <Layers3 aria-hidden="true" />View your production queue
            </li>
            <li>
              <CalendarDays aria-hidden="true" />Prioritize orders by due date
            </li>
            <li>
              <CircleCheck aria-hidden="true" />Track work through completion
            </li>
          </ul>
        </div>
      </aside>

      <section class="sign-in" aria-labelledby="login-heading">
        <h1 id="login-heading">Welcome back</h1>
        <p>Sign in to manage your production orders.</p>
        <form :aria-busy="busy" @submit.prevent="submit">
          <div class="field">
            <label for="username">Username</label>
            <input id="username" name="username" required autocomplete="username" placeholder="Enter your username"
              autocapitalize="none" :spellcheck="false" :disabled="busy" :aria-invalid="!!fields?.username"
              :aria-describedby="fields?.username ? 'username-error' : undefined" />
            <span v-if="fields?.username" id="username-error" class="field-error" role="alert">
              {{ fields.username.join(' ') }}
            </span>
          </div>
          <div class="field">
            <label for="password">Password</label>
            <div class="password">
              <input id="password" name="password" required autocomplete="current-password"
                :type="reveal ? 'text' : 'password'" placeholder="Enter your password" :disabled="busy"
                :aria-invalid="!!fields?.password"
                :aria-describedby="fields?.password ? 'password-error' : undefined" />
              <button class="icon-btn" type="button" :disabled="busy"
                :aria-label="reveal ? 'Hide password' : 'Show password'" aria-controls="password"
                @click="reveal = !reveal">
                <component :is="reveal ? EyeOff : Eye" :size="19" aria-hidden="true" />
              </button>
            </div>
            <span v-if="fields?.password" id="password-error" class="field-error" role="alert">
              {{ fields.password.join(' ') }}
            </span>
          </div>
          <p v-if="error" class="form-error" role="alert">{{ error }}</p>
          <button type="submit" class="btn btn-primary" :disabled="busy">
            {{ busy ? 'Signing in…' : 'Sign in' }}
            <LoaderCircle v-if="busy" class="spinning" :size="18" aria-hidden="true" />
            <ArrowRight v-else :size="18" aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  </main>
</template>

<style scoped>
.login {
  min-height: 100svh;
  display: grid;
  place-items: center;
  padding: clamp(0.75rem, 4vw, 3rem);
}

.login-panel {
  display: grid;
  grid-template-columns: 49% 1fr;
  width: min(100%, 66rem);
  min-height: 38rem;
  padding: 0.75rem;
  border: 1px solid var(--line);
  border-radius: 1.625rem;
  background: var(--surface);
  box-shadow: var(--shadow);
}

.artwork {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4rem;
  padding: clamp(1.75rem, 3vw, 2.75rem);
  color: white;
  background:
    linear-gradient(160deg, #01281966, transparent 35%, #001c10a8 72%, #00180fe8),
    url('../../assets/login-banner.jpg') center / cover;
  border-radius: 1.0625rem;
}

.artwork img {
  filter: brightness(0) invert(1);
}

.intro {
  width: 100%;
}

h2 {
  font-size: clamp(1.9rem, 3vw, 2.375rem);
  font-weight: 600;
  letter-spacing: -0.045em;
  line-height: 1.1;
}

ul {
  margin: 1.75rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.625rem;
}

li {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.9rem 1rem;
  font-size: 0.9375rem;
  font-weight: 500;
  background: #07271c45;
  border: 1px solid #ffffff40;
  border-radius: 0.875rem;
  backdrop-filter: blur(12px);
}

li svg {
  color: var(--accent);
  width: 1.25rem;
  height: 1.25rem;
}

.sign-in {
  align-self: center;
  justify-self: center;
  width: min(76%, 24rem);
  padding: 2rem 0;
  text-align: center;
}

h1 {
  font-size: 2rem;
  line-height: 1.2;
  font-weight: 660;
  letter-spacing: -0.045em;
}

.sign-in>p {
  margin-top: 0.5rem;
  color: var(--muted);
  font-size: 0.9375rem;
}

form {
  margin-top: 2rem;
  display: grid;
  gap: 1.25rem;
  text-align: left;
}

.password {
  position: relative;
}

.password input {
  padding-right: 3rem;
}

.password button {
  position: absolute;
  top: 50%;
  right: 0.35rem;
  transform: translateY(-50%);
}

.btn {
  min-height: 3rem;
  margin-top: 0.25rem;
}

@media (max-width: 49rem) {
  .login-panel {
    max-width: 29rem;
    min-height: 0;
    padding: 0.5rem;
    grid-template-columns: minmax(0, 1fr);
    border-radius: 1.25rem;
  }

  .artwork {
    border-radius: 0.875rem;
    padding: 1.5rem;
    min-height: clamp(6rem, 18vh, 9rem);
    align-items: center;
    justify-content: center;
    background-position: 50% 38%;
  }

  .intro {
    display: none;
  }

  .sign-in {
    width: 100%;
    padding: 1.75rem clamp(0.625rem, 4vw, 1.5rem) 1.25rem;
  }

  h1 {
    font-size: 1.75rem;
  }

  form {
    margin-top: 1.5rem;
    gap: 1rem;
  }
}
</style>
