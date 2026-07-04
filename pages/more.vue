<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';
import { catalogInfo, syncCatalog } from '~/lib/db/catalog';
import { engineName } from '~/lib/scanner/engine';
import { fmtInt, fmtDateTime, roleLabel } from '~/lib/format';

const auth = useAuthStore();
const { showToast } = useToast();

const info = ref<{ count: number; since: string | null } | null>(null);
const engine = ref('');
const syncing = ref(false);

onMounted(async () => {
  info.value = await catalogInfo().catch(() => null);
  engine.value = await engineName();
});

async function refreshCatalog() {
  syncing.value = true;
  try {
    const n = await syncCatalog();
    info.value = await catalogInfo();
    showToast(n ? `Каталог обновлён: +${fmtInt(n)}` : 'Каталог актуален', 'success');
  } catch {
    showToast('Нет связи с сервером', 'error');
  } finally {
    syncing.value = false;
  }
}

async function onLogout() {
  await auth.logout();
  navigateTo('/login');
}

const adminLinks = [
  { perm: 'admin:users', route: '/admin/users', icon: 'users', label: 'Пользователи' },
  { perm: 'admin:roles', route: '/admin/roles', icon: 'key-round', label: 'Роли и права' },
  { perm: 'admin:modules', route: '/admin/modules', icon: 'sliders-horizontal', label: 'Модули' },
  { perm: 'admin:journal', route: '/admin/journal', icon: 'scroll-text', label: 'Журнал событий' },
];
</script>

<template>
  <div>
    <div class="page-head">
      <h1><Icon name="ellipsis" :size="22" /> Ещё</h1>
    </div>

    <section class="card">
      <div class="card-header"><h3><Icon name="users" /> {{ auth.user?.full_name || auth.user?.username }}</h3></div>
      <p class="muted" style="margin:0">
        Логин: <span class="mono">{{ auth.user?.username }}</span><br />
        Роли: {{ auth.user?.roles?.map(roleLabel).join(', ') || '—' }}
      </p>
    </section>

    <section class="card" style="margin-top:14px">
      <div class="card-header">
        <h3><Icon name="boxes" /> Офлайн-каталог</h3>
        <button class="btn-icon" title="Обновить" :disabled="syncing" @click="refreshCatalog">
          <Icon :name="syncing ? 'loader' : 'refresh-cw'" />
        </button>
      </div>
      <p v-if="info" class="muted" style="margin:0">
        Товаров на устройстве: <strong>{{ fmtInt(info.count) }}</strong><br />
        <template v-if="info.since">Обновлён: {{ fmtDateTime(info.since) }}<br /></template>
        Движок сканера: <span class="mono">{{ engine === 'native' ? 'BarcodeDetector (нативный)' : 'zxing-wasm' }}</span>
      </p>
      <p v-else class="muted" style="margin:0">Каталог ещё не загружен.</p>
    </section>

    <section v-if="adminLinks.some((l) => auth.can(l.perm))" class="card" style="margin-top:14px">
      <div class="card-header"><h3><Icon name="shield" /> Администрирование</h3></div>
      <div class="more-list">
        <template v-for="l in adminLinks" :key="l.route">
          <button v-if="auth.can(l.perm)" class="more-item" @click="navigateTo(l.route)">
            <Icon :name="l.icon" :size="19" /> {{ l.label }}
            <span class="chev"><Icon name="chevron-right" :size="17" /></span>
          </button>
        </template>
      </div>
    </section>

    <section class="card" style="margin-top:14px">
      <div class="more-list">
        <button class="more-item danger" @click="onLogout">
          <Icon name="log-out" :size="19" /> Выйти из системы
        </button>
      </div>
    </section>
  </div>
</template>
