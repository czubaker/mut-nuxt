<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';
import { useWarehouseStore } from '~/stores/warehouse';
import { fmtCell } from '~/lib/format';

definePageMeta({ permission: 'module:reports' });

interface ReportData {
  name: string; period: boolean;
  columns: Array<{ key: string; label: string; align?: string }>;
  rows: unknown[][];
}

const route = useRoute();
const wh = useWarehouseStore();
const key = String(route.params.key);

const data = ref<ReportData | null>(null);
const error = ref('');

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const from = ref(isoDay(new Date(Date.now() - 6 * 864e5)));
const to = ref(isoDay(new Date()));

async function run() {
  if (!wh.selectedId) return;
  error.value = '';
  data.value = null;
  try {
    data.value = await api.get<ReportData>(`/reports/${key}`, {
      warehouse_id: wh.selectedId, from: from.value, to: to.value,
    });
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось построить отчёт';
  }
}

watch(() => wh.selectedId, run, { immediate: true });
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/modules/reports')"><Icon name="arrow-left" /></button>
      <h1>{{ data?.name || 'Отчёт' }}</h1>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="data?.period" class="period-row">
      <Icon name="calendar-days" :size="17" />
      <input v-model="from" type="date" @change="run" />
      —
      <input v-model="to" type="date" @change="run" />
    </div>

    <div v-if="!data && !error" class="product-loading"><div class="spinner"></div></div>
    <template v-else-if="data">
      <div v-if="data.rows.length === 0" class="empty-state card">
        <Icon name="folder-open" :size="30" /><p>Нет данных за период</p>
      </div>
      <section v-else class="card table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th v-for="c in data.columns" :key="c.key" :class="c.align === 'right' ? 'num' : ''">
                {{ c.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in data.rows" :key="i">
              <td
                v-for="(cell, j) in row" :key="j"
                :class="data.columns[j]?.align === 'right' ? 'num' : ''"
              >
                {{ fmtCell(cell) }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </div>
</template>
