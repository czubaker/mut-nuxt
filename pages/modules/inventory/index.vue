<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';
import { useWarehouseStore } from '~/stores/warehouse';
import { fmtInt, fmtDateTime, statusLabel, statusClass } from '~/lib/format';

definePageMeta({ permission: 'module:inventory' });

interface Session {
  id: number; name: string; status: string; created_at: string;
  total_lines: number; counted_lines: number; diff_lines: number;
}

const wh = useWarehouseStore();
const { showToast } = useToast();

const sessions = ref<Session[] | null>(null);
const error = ref('');
const formOpen = ref(false);
const name = ref('');
const creating = ref(false);

async function load() {
  if (!wh.selectedId) return;
  error.value = '';
  try {
    sessions.value = await api.get<Session[]>('/inventory', { warehouse_id: wh.selectedId });
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
    sessions.value = [];
  }
}

watch(() => wh.selectedId, load, { immediate: true });

async function create() {
  creating.value = true;
  try {
    const s = await api.post<Session>('/inventory', { warehouse_id: wh.selectedId, name: name.value.trim() });
    formOpen.value = false;
    name.value = '';
    navigateTo(`/modules/inventory/${s.id}`);
  } catch (e) {
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  } finally {
    creating.value = false;
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon name="clipboard-check" :size="22" /> Инвентаризация</h1>
      <button class="btn btn-primary" @click="formOpen = true"><Icon name="plus" /> Начать</button>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="sessions === null" class="product-loading"><div class="spinner"></div></div>
    <div v-else-if="sessions.length === 0" class="empty-state card">
      <Icon name="folder-open" :size="30" /><p>Инвентаризаций ещё не было</p>
    </div>
    <div v-else class="doc-list">
      <div
        v-for="s in sessions" :key="s.id"
        class="doc-item card" role="button" tabindex="0"
        @click="navigateTo(`/modules/inventory/${s.id}`)"
        @keydown.enter="navigateTo(`/modules/inventory/${s.id}`)"
      >
        <div class="doc-main">
          <div class="line-name">{{ s.name }}</div>
          <div class="doc-contractor">
            Посчитано {{ fmtInt(s.counted_lines) }} из {{ fmtInt(s.total_lines) }}
            <template v-if="s.diff_lines > 0">
              · <span style="color:var(--danger);font-weight:600">{{ fmtInt(s.diff_lines) }} расх.</span>
            </template>
          </div>
          <div class="progress" style="margin-top:8px">
            <i :style="{ width: (s.total_lines ? Math.round((s.counted_lines / s.total_lines) * 100) : 0) + '%' }"></i>
          </div>
        </div>
        <div class="doc-side">
          <span class="status-badge" :class="statusClass(s.status)">{{ statusLabel(s.status) }}</span>
          <span class="doc-qty">{{ fmtDateTime(s.created_at) }}</span>
        </div>
        <Icon name="chevron-right" :size="18" />
      </div>
    </div>

    <div v-if="formOpen" class="modal-overlay" @click.self="formOpen = false">
      <div class="card modal-form">
        <h3>Новая инвентаризация</h3>
        <p class="muted" style="margin-top:-8px">
          Снимем текущие остатки склада как учётные — дальше сканируйте фактические.
        </p>
        <label class="field">
          <span>Название (зона, стеллажи)</span>
          <input v-model="name" placeholder="Напр.: Зона Б, стеллажи 5–8" />
        </label>
        <div class="modal-actions">
          <button class="btn btn-secondary" @click="formOpen = false">Отмена</button>
          <button class="btn btn-primary" :disabled="creating" @click="create">
            <Icon :name="creating ? 'loader' : 'check'" /> Начать
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
