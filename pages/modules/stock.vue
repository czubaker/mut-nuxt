<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';
import { useWarehouseStore } from '~/stores/warehouse';
import { fmtInt, fmtQty, fmtMoney } from '~/lib/format';

definePageMeta({ permission: 'module:stock' });

interface Row {
  id: number; sku: string; barcode: string; name: string;
  unit: string; price: number; qty: number;
}

const wh = useWarehouseStore();
const rows = ref<Row[] | null>(null);
const total = ref(0);
const q = ref('');
const offset = ref(0);
const LIMIT = 50;
const error = ref('');
const detail = ref<any>(null);
let qTimer: ReturnType<typeof setTimeout> | undefined;

async function load(reset = false) {
  if (!wh.selectedId) return;
  if (reset) offset.value = 0;
  error.value = '';
  try {
    const data = await api.get<{ rows: Row[]; total: number }>('/stock', {
      warehouse_id: wh.selectedId, q: q.value, limit: LIMIT, offset: offset.value,
    });
    rows.value = reset || rows.value === null ? data.rows : [...rows.value, ...data.rows];
    total.value = data.total;
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
    rows.value = [];
  }
}

watch(() => wh.selectedId, () => load(true), { immediate: true });

function onSearch() {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => load(true), 300);
}

async function openDetail(r: Row) {
  try {
    detail.value = await api.get('/scan', { barcode: r.barcode });
  } catch {
    detail.value = { product: r, stock: null, offline: true };
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon name="search" :size="22" /> Остатки</h1>
      <span v-if="rows" class="badge">{{ fmtInt(total) }} поз.</span>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div class="search-row">
      <input v-model="q" placeholder="Название, артикул или штрихкод" @input="onSearch" />
    </div>

    <div v-if="rows === null" class="product-loading"><div class="spinner"></div></div>
    <section v-else class="card">
      <div class="stock-list">
        <div
          v-for="r in rows" :key="r.id"
          class="stock-item" role="button" tabindex="0"
          @click="openDetail(r)" @keydown.enter="openDetail(r)"
        >
          <div class="line-main">
            <div class="line-name">{{ r.name }}</div>
            <div class="line-meta">{{ r.sku }} · {{ fmtMoney(r.price) }}</div>
          </div>
          <div class="stock-qty" :class="{ zero: r.qty <= 0 }">
            {{ fmtQty(r.qty) }}<span class="unit">{{ r.unit }}</span>
          </div>
        </div>
        <div v-if="rows.length === 0" class="empty-state">
          <Icon name="folder-open" :size="26" /><p>Ничего не найдено</p>
        </div>
      </div>
      <button
        v-if="rows.length < total" class="btn btn-secondary list-more"
        @click="offset += LIMIT; load()"
      >
        Показать ещё ({{ fmtInt(total - rows.length) }})
      </button>
    </section>

    <div v-if="detail" class="modal-overlay" @click.self="detail = null">
      <div class="card modal-form">
        <div class="card-header">
          <h3><Icon name="package" /> Товар</h3>
          <button class="btn-icon" @click="detail = null"><Icon name="x" /></button>
        </div>
        <ProductCard :product="detail.product" :stock="detail.stock" :offline="detail.offline" />
      </div>
    </div>
  </div>
</template>
