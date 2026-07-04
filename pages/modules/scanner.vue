<script setup lang="ts">
// Свободное сканирование: камера/файл/ручной ввод → карточка товара с
// остатками. Офлайн — резолв из локального каталога (IndexedDB).
import { api, type ApiError } from '~/lib/api';
import { decodeFile, type DecodedCode } from '~/lib/scanner/engine';
import { lookupLocal } from '~/lib/db/catalog';
import {
  allHistory, addHistory, deleteHistory as dbDelete, clearHistory as dbClear,
  type HistoryItem,
} from '~/lib/db/history';

definePageMeta({ permission: 'module:scanner' });

const history = ref<HistoryItem[]>([]);
const result = ref<{ text: string; type: string } | null>(null);
const card = ref<any>({ state: null }); // null | loading | found | offline | error
const sheetOpen = ref(false);
const manual = ref('');

onMounted(async () => {
  history.value = await allHistory();
});

async function handleDecoded(text: string, type: string) {
  result.value = { text, type };
  await saveHistory(text, type);
  if (isUrl(text)) {
    card.value = { state: null };
    return;
  }
  await lookup(text);
}

async function lookup(code: string) {
  card.value = { state: 'loading' };
  try {
    const data = await api.get<any>('/scan', { barcode: code });
    card.value = { state: 'found', product: data.product, stock: data.stock };
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 404) {
      card.value = { state: 'error', error: err.detail || 'Товар не найден в каталоге' };
      return;
    }
    // Network failure → offline catalog.
    const local = await lookupLocal(code).catch(() => undefined);
    card.value = local
      ? { state: 'offline', product: local }
      : { state: 'error', error: 'Нет связи, и товара нет в офлайн-каталоге' };
  }
}

function onManual() {
  const code = manual.value.trim();
  if (!code) return;
  manual.value = '';
  handleDecoded(code, 'manual');
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const code = await decodeFile(file);
    if (code && code.text) handleDecoded(code.text, code.format || 'FILE');
    else card.value = { state: 'error', error: 'Код на изображении не найден' };
  } catch {
    card.value = { state: 'error', error: 'Код на изображении не найден' };
  }
}

async function saveHistory(text: string, type: string) {
  if (history.value[0]?.text === text && Date.now() - history.value[0].id < 5000) return;
  const item = { id: Date.now(), text, type, time: new Date().toLocaleString() };
  history.value = [item, ...history.value];
  await addHistory(item);
}
async function removeHistory(id: number) {
  history.value = history.value.filter((i) => i.id !== id);
  await dbDelete(id);
}
async function clearAll() {
  if (!confirm('Очистить историю?')) return;
  history.value = [];
  await dbClear();
}

function isUrl(s: string): boolean {
  try {
    const u = new URL(s.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}
const copy = (text: string) => navigator.clipboard?.writeText(text);

function onSheetDetect(code: DecodedCode) {
  sheetOpen.value = false;
  handleDecoded(code.text, code.format);
}
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon name="scan-barcode" :size="22" /> Сканер</h1>
    </div>

    <section class="card">
      <div class="scan-row">
        <input
          v-model="manual" placeholder="Штрихкод или артикул" inputmode="numeric"
          @keydown.enter="onManual"
        />
        <button class="btn btn-primary" title="Камера" @click="sheetOpen = true">
          <Icon name="camera" />
        </button>
      </div>
      <div class="scanner-actions">
        <button class="btn btn-secondary" :disabled="!manual.trim()" @click="onManual">
          <Icon name="keyboard" /> Найти
        </button>
        <label class="btn btn-secondary file-btn">
          <Icon name="image" /> Скан из файла
          <input type="file" accept="image/*" hidden @change="onFile" />
        </label>
      </div>
    </section>

    <div class="sidebar-grid">
      <section v-if="result && isUrl(result.text)" class="card">
        <div class="card-header">
          <h2><Icon name="file-text" /> Ссылка</h2>
          <span class="badge">{{ String(result.type).replace(/_/g, ' ') }}</span>
        </div>
        <textarea class="result-text" readonly :value="result.text"></textarea>
        <div class="action-grid">
          <button class="btn btn-action" @click="copy(result.text)"><Icon name="copy" /> Копировать</button>
          <a class="btn btn-action" :href="result.text" target="_blank" rel="noopener">
            <Icon name="external-link" /> Открыть
          </a>
        </div>
      </section>

      <section v-if="card.state" class="card">
        <div class="card-header">
          <h2><Icon name="package" /> Товар</h2>
          <span
            class="badge"
            :class="card.state === 'found' ? 'badge-success' : card.state === 'error' ? 'badge-danger' : ''"
          >
            {{ card.state === 'loading' ? 'Поиск…' : card.state === 'found' ? 'Найден' : card.state === 'offline' ? 'Офлайн' : 'Не найден' }}
          </span>
        </div>
        <div v-if="card.state === 'loading'" class="product-loading"><div class="spinner"></div></div>
        <div v-else-if="card.state === 'error'" class="empty-state">
          <Icon name="alert-circle" :size="26" /><p>{{ card.error }}</p>
        </div>
        <ProductCard v-else :product="card.product" :stock="card.stock" :offline="card.state === 'offline'" />
      </section>

      <section class="card">
        <div class="card-header">
          <h2><Icon name="history" /> История</h2>
          <button class="btn-icon" title="Очистить" @click="clearAll"><Icon name="trash-2" /></button>
        </div>
        <ul v-if="history.length" class="history-list">
          <li v-for="item in history" :key="item.id" class="history-item">
            <div
              class="history-item-main" role="button" tabindex="0"
              @click="handleDecoded(item.text, item.type)"
              @keydown.enter="handleDecoded(item.text, item.type)"
            >
              <span class="history-item-title">{{ item.text }}</span>
              <div class="history-item-meta">
                <span class="chip">{{ String(item.type).replace(/_/g, ' ') }}</span><span>{{ item.time }}</span>
              </div>
            </div>
            <button class="btn-icon" @click="removeHistory(item.id)"><Icon name="x" /></button>
          </li>
        </ul>
        <div v-else class="empty-state"><Icon name="folder-open" :size="26" /><p>История пуста</p></div>
      </section>
    </div>

    <ScanSheet v-if="sheetOpen" @detect="onSheetDetect" @close="sheetOpen = false" />
  </div>
</template>
