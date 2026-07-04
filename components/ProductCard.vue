<script setup lang="ts">
// Product details + per-warehouse stock (as returned by GET /api/scan).
import { fmtMoney, fmtQty } from '~/lib/format';

defineProps<{
  product: { name: string; sku: string; barcode: string; price: number; unit: string };
  stock?: Array<{ warehouse_id: number; warehouse: string; qty: number }> | null;
  offline?: boolean;
}>();
</script>

<template>
  <div class="product-info">
    <h3>{{ product.name }}</h3>
    <div class="product-details-grid">
      <div class="detail-item"><span class="detail-label">Артикул</span><span class="detail-value mono">{{ product.sku }}</span></div>
      <div class="detail-item"><span class="detail-label">Штрихкод</span><span class="detail-value mono">{{ product.barcode }}</span></div>
      <div class="detail-item"><span class="detail-label">Цена</span><span class="detail-value">{{ fmtMoney(product.price) }}</span></div>
      <div class="detail-item"><span class="detail-label">Ед.</span><span class="detail-value">{{ product.unit }}</span></div>
    </div>
    <p v-if="offline" class="muted">
      <Icon name="wifi-off" :size="14" /> Офлайн: карточка из локального каталога, остатки недоступны.
    </p>
    <table v-else-if="stock?.length" class="data-table">
      <thead><tr><th>Склад</th><th class="num">Остаток</th></tr></thead>
      <tbody>
        <tr v-for="r in stock" :key="r.warehouse_id">
          <td>{{ r.warehouse }}</td>
          <td class="num"><strong>{{ fmtQty(r.qty) }}</strong> {{ product.unit }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="muted">Нет остатков на складах.</p>
  </div>
</template>
