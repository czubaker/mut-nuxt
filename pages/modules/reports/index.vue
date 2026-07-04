<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';

definePageMeta({ permission: 'module:reports' });

interface ReportDef { key: string; name: string; desc: string; icon: string }

const reports = ref<ReportDef[] | null>(null);
const error = ref('');

onMounted(async () => {
  try {
    reports.value = await api.get<ReportDef[]>('/reports');
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
    reports.value = [];
  }
});
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon name="bar-chart-3" :size="22" /> Отчёты</h1>
      <span v-if="reports" class="badge">{{ reports.length }} форм</span>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="reports === null" class="product-loading"><div class="spinner"></div></div>
    <div v-else class="report-grid">
      <div
        v-for="r in reports" :key="r.key"
        class="mod-tile card" role="button" tabindex="0"
        @click="navigateTo(`/modules/reports/${r.key}`)"
        @keydown.enter="navigateTo(`/modules/reports/${r.key}`)"
      >
        <span class="mod-arrow"><Icon name="chevron-right" :size="17" /></span>
        <div class="mod-ico"><Icon :name="r.icon" :size="22" /></div>
        <div>
          <div class="mod-name">{{ r.name }}</div>
          <div class="report-desc">{{ r.desc }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
