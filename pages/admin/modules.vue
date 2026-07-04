<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';

definePageMeta({ permission: 'admin:modules' });

interface ModRow { key: string; name: string; icon: string; permission: string; enabled: boolean }

const { showToast } = useToast();
const modules = ref<ModRow[] | null>(null);
const error = ref('');

onMounted(async () => {
  try {
    modules.value = await api.get<ModRow[]>('/admin/modules');
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
    modules.value = [];
  }
});

async function toggle(m: ModRow) {
  const next = !m.enabled;
  m.enabled = next;
  try {
    await api.patch(`/admin/modules/${m.key}`, { enabled: next });
    showToast(`«${m.name}» ${next ? 'включён' : 'выключен'}`, 'success', 1500);
  } catch (e) {
    m.enabled = !next;
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/admin')"><Icon name="arrow-left" /></button>
      <h1><Icon name="sliders-horizontal" :size="22" /> Модули</h1>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="modules === null" class="product-loading"><div class="spinner"></div></div>
    <section v-else class="card">
      <p class="muted" style="margin-top:0">
        Выключенный модуль исчезает с дашборда у всех пользователей. Права ролей не меняются.
      </p>
      <div class="mod-list">
        <div
          v-for="m in modules" :key="m.key"
          class="mod-row" style="border:1px solid var(--border); border-radius: var(--radius-sm)"
        >
          <div class="mod-ico"><Icon :name="m.icon" :size="20" /></div>
          <div class="mod-main">
            <div class="mod-name">{{ m.name }}</div>
            <div class="mod-badge mono">{{ m.permission }}</div>
          </div>
          <label class="toggle">
            <input type="checkbox" :checked="m.enabled" @change="toggle(m)" />
            <i></i>
          </label>
        </div>
      </div>
    </section>
  </div>
</template>
