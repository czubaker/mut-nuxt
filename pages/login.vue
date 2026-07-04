<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';
import type { ApiError } from '~/lib/api';

definePageMeta({ layout: 'auth', public: true });

const auth = useAuthStore();
const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function onSubmit() {
  error.value = '';
  loading.value = true;
  try {
    await auth.login(username.value, password.value);
    navigateTo('/');
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось войти';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login-wrap">
    <form class="card login-card" @submit.prevent="onSubmit">
      <div class="login-logo"><Icon name="warehouse" :size="30" /></div>
      <h1>Складской учёт</h1>
      <p class="login-sub">Вход в систему</p>

      <label class="field">
        <span>Логин</span>
        <input v-model="username" type="text" autocomplete="username" required autofocus />
      </label>
      <label class="field">
        <span>Пароль</span>
        <input v-model="password" type="password" autocomplete="current-password" required />
      </label>

      <p v-if="error" class="form-error">{{ error }}</p>

      <button class="btn btn-primary" type="submit" :disabled="loading">
        <Icon :name="loading ? 'loader' : 'log-in'" /> {{ loading ? 'Вход…' : 'Войти' }}
      </button>
    </form>
  </div>
</template>
