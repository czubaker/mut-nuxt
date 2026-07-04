<script setup lang="ts">
// Shared list screen for receiving docs / shipping orders.
import { api, type ApiError } from '~/lib/api';
import { useWarehouseStore } from '~/stores/warehouse';
import { fmtQty, statusLabel, statusClass } from '~/lib/format';

const props = defineProps<{
  base: 'receiving' | 'shipping';
  title: string;
  icon: string;
  emptyText: string;
}>();

interface DocRow {
  id: number; number: string; contractor: string; status: string;
  expected_qty: number; actual_qty: number;
}

const wh = useWarehouseStore();
const docs = ref<DocRow[] | null>(null);
const error = ref('');

async function load() {
  if (!wh.selectedId) return;
  error.value = '';
  try {
    docs.value = await api.get<DocRow[]>(`/${props.base}`, { warehouse_id: wh.selectedId });
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
    docs.value = [];
  }
}

watch(() => wh.selectedId, load, { immediate: true });

const progress = (d: DocRow) =>
  d.expected_qty ? Math.min(100, Math.round((d.actual_qty / d.expected_qty) * 100)) : 0;
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon :name="icon" :size="22" /> {{ title }}</h1>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="docs === null" class="product-loading"><div class="spinner"></div></div>
    <div v-else-if="docs.length === 0" class="empty-state card">
      <Icon name="folder-open" :size="30" />
      <p>{{ emptyText }}</p>
    </div>
    <div v-else class="doc-list">
      <div
        v-for="d in docs" :key="d.id"
        class="doc-item card" role="button" tabindex="0"
        @click="navigateTo(`/modules/${base}/${d.id}`)"
        @keydown.enter="navigateTo(`/modules/${base}/${d.id}`)"
      >
        <div class="doc-main">
          <div class="doc-number">{{ d.number }}</div>
          <div class="doc-contractor">{{ d.contractor }}</div>
          <div class="progress" :class="{ full: progress(d) >= 100 }" style="margin-top:8px">
            <i :style="{ width: progress(d) + '%' }"></i>
          </div>
        </div>
        <div class="doc-side">
          <span class="status-badge" :class="statusClass(d.status)">{{ statusLabel(d.status) }}</span>
          <span class="doc-qty">{{ fmtQty(d.actual_qty) }} / {{ fmtQty(d.expected_qty) }}</span>
        </div>
        <Icon name="chevron-right" :size="18" />
      </div>
    </div>
  </div>
</template>
