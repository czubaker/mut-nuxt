<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';

definePageMeta({ anyPermission: ['admin:users', 'admin:roles', 'admin:modules', 'admin:journal'] });

const auth = useAuthStore();

const tiles = [
  { perm: 'admin:users', route: '/admin/users', icon: 'users', name: 'Пользователи' },
  { perm: 'admin:roles', route: '/admin/roles', icon: 'key-round', name: 'Роли и права' },
  { perm: 'admin:modules', route: '/admin/modules', icon: 'sliders-horizontal', name: 'Модули' },
  { perm: 'admin:journal', route: '/admin/journal', icon: 'scroll-text', name: 'Журнал событий' },
];
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon name="shield" :size="22" /> Администрирование</h1>
    </div>

    <div class="mod-grid">
      <template v-for="t in tiles" :key="t.route">
        <div
          v-if="auth.can(t.perm)"
          class="mod-tile card" role="button" tabindex="0"
          @click="navigateTo(t.route)" @keydown.enter="navigateTo(t.route)"
        >
          <span class="mod-arrow"><Icon name="chevron-right" :size="17" /></span>
          <div class="mod-ico"><Icon :name="t.icon" :size="23" /></div>
          <div class="mod-name">{{ t.name }}</div>
        </div>
      </template>
    </div>
  </div>
</template>
