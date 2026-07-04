<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';
import { syncCatalog } from '~/lib/db/catalog';

const auth = useAuthStore();

// First successful login/session → background catalog sync for offline scans;
// refresh whenever connectivity comes back.
let syncedFor = 0;
watch(
  () => auth.user?.id,
  (id) => {
    if (id && id !== syncedFor) {
      syncedFor = id;
      syncCatalog().catch(() => {});
    }
  },
  { immediate: true },
);

onMounted(() => {
  const onOnline = () => syncCatalog().catch(() => {});
  window.addEventListener('online', onOnline);
  onUnmounted(() => window.removeEventListener('online', onOnline));
});
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
