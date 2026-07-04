<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';
import { useWarehouseStore } from '~/stores/warehouse';

const auth = useAuthStore();
const wh = useWarehouseStore();
const { openTasks } = useNotify();
const { toast } = useToast();
const route = useRoute();

const whMenuOpen = ref(false);

onMounted(() => {
  wh.load().catch(() => {});
  const close = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest('.wh-wrap')) whMenuOpen.value = false;
  };
  document.addEventListener('click', close);
  onUnmounted(() => document.removeEventListener('click', close));
});

const initials = computed(() => {
  const src = (auth.user?.full_name || auth.user?.username || '?').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
});

function pick(id: number) {
  wh.select(id);
  whMenuOpen.value = false;
}

const tabs = [
  { route: '/', icon: 'house', label: 'Главная', match: (p: string) => p === '/' },
  { route: '/modules/scanner', icon: 'scan-barcode', label: 'Сканер', match: (p: string) => p === '/modules/scanner' },
  { route: '/tasks', icon: 'list-todo', label: 'Задачи', match: (p: string) => p === '/tasks' },
  { route: '/more', icon: 'ellipsis', label: 'Ещё', match: (p: string) => p === '/more' || p.startsWith('/admin') },
];
</script>

<template>
  <div class="app-container">
    <header class="app-header">
      <div class="wh-wrap">
        <button class="wh-pill" @click="whMenuOpen = !whMenuOpen">
          <Icon name="warehouse" :size="17" />
          {{ wh.current?.name || 'Склад' }}
          <span class="caret"><Icon name="chevron-down" :size="15" /></span>
        </button>
        <div v-if="whMenuOpen" class="wh-menu">
          <button
            v-for="w in wh.list" :key="w.id"
            :class="{ active: w.id === wh.selectedId }"
            @click="pick(w.id)"
          >
            <Icon name="warehouse" :size="15" /> {{ w.name }}
          </button>
        </div>
      </div>

      <div class="user-area">
        <button class="btn-icon bell-wrap" title="Задачи" @click="navigateTo('/tasks')">
          <Icon name="bell" :size="21" />
          <span v-if="openTasks > 0" class="bell-badge">{{ openTasks > 99 ? '99+' : openTasks }}</span>
        </button>
        <button class="avatar" :title="auth.user?.full_name || auth.user?.username" @click="navigateTo('/more')">
          {{ initials }}
        </button>
      </div>
    </header>

    <main class="shell-main with-tabbar">
      <slot />
    </main>

    <nav class="tabbar">
      <NuxtLink
        v-for="t in tabs" :key="t.route" :to="t.route"
        :class="{ active: t.match(route.path) }"
      >
        <Icon :name="t.icon" :size="21" />
        {{ t.label }}
      </NuxtLink>
    </nav>

    <div v-if="toast" class="toast" :class="toast.type">{{ toast.text }}</div>
  </div>
</template>
