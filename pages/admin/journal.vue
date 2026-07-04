<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';
import { fmtInt, fmtDateTime } from '~/lib/format';

definePageMeta({ permission: 'admin:journal' });

interface Ev { id: number; ts: string; username: string; kind: string; message: string }

const events = ref<Ev[]>([]);
const total = ref(0);
const offset = ref(0);
const LIMIT = 50;
const loaded = ref(false);
const error = ref('');

onMounted(() => load(true));

async function load(reset = false) {
  if (reset) offset.value = 0;
  try {
    const data = await api.get<{ events: Ev[]; total: number }>('/admin/journal', {
      limit: LIMIT, offset: offset.value,
    });
    events.value = reset ? data.events : [...events.value, ...data.events];
    total.value = data.total;
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
  } finally {
    loaded.value = true;
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/admin')"><Icon name="arrow-left" /></button>
      <h1><Icon name="scroll-text" :size="22" /> Журнал событий</h1>
      <span v-if="loaded" class="badge">{{ fmtInt(total) }}</span>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="!loaded" class="product-loading"><div class="spinner"></div></div>
    <div v-else-if="events.length === 0" class="empty-state card">
      <Icon name="folder-open" :size="30" /><p>Журнал пуст</p>
    </div>
    <section v-else class="card">
      <div class="line-list">
        <div v-for="e in events" :key="e.id" class="event-item">
          <span class="event-dot" :class="e.kind"></span>
          <div class="line-main">
            <div class="event-msg">{{ e.message }}</div>
            <div class="event-meta">{{ fmtDateTime(e.ts) }} · {{ e.username || 'система' }}</div>
          </div>
        </div>
      </div>
      <button
        v-if="events.length < total" class="btn btn-secondary list-more"
        @click="offset += LIMIT; load()"
      >
        Показать ещё ({{ fmtInt(total - events.length) }})
      </button>
    </section>
  </div>
</template>
