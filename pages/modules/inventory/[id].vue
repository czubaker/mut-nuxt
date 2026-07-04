<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';
import { fmtInt, fmtQty, statusLabel, statusClass } from '~/lib/format';
import type { DecodedCode } from '~/lib/scanner/engine';

definePageMeta({ permission: 'module:inventory' });

interface Session {
  id: number; name: string; status: string;
  total_lines: number; counted_lines: number; diff_lines: number;
}
interface Line {
  id: number; sku: string; barcode: string; name: string; unit: string;
  expected_qty: number; counted_qty: number | null;
}

const route = useRoute();
const id = String(route.params.id);
const { showToast } = useToast();

const sess = ref<Session | null>(null);
const lines = ref<Line[]>([]);
const total = ref(0);
const mode = ref('all'); // all | uncounted | diff
const q = ref('');
const offset = ref(0);
const LIMIT = 50;
const error = ref('');
const manual = ref('');
const qty = ref(1);
const sheetOpen = ref(false);
const busy = ref(false);
let qTimer: ReturnType<typeof setTimeout> | undefined;

onMounted(load);

async function load() {
  try {
    sess.value = await api.get<Session>(`/inventory/${id}`);
    await loadLines(true);
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не найдено';
  }
}

async function loadLines(reset = false) {
  if (reset) offset.value = 0;
  const data = await api.get<{ lines: Line[]; total: number }>(`/inventory/${id}/lines`, {
    mode: mode.value, q: q.value, limit: LIMIT, offset: offset.value,
  });
  lines.value = reset ? data.lines : [...lines.value, ...data.lines];
  total.value = data.total;
}

function setMode(m: string) {
  mode.value = m;
  loadLines(true);
}

function onSearch() {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => loadLines(true), 300);
}

async function scan(code: string, n: number) {
  if (busy.value || !code) return;
  busy.value = true;
  try {
    const line = await api.post<Line>(`/inventory/${id}/scan`, { barcode: code, qty: Number(n) || 1 });
    showToast(`${line.name}: посчитано ${fmtQty(line.counted_qty)}`, 'success', 1800);
    sess.value = await api.get<Session>(`/inventory/${id}`);
    await loadLines(true);
  } catch (e) {
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  } finally {
    busy.value = false;
  }
}

function onManual() {
  const code = manual.value.trim();
  if (!code) return;
  manual.value = '';
  scan(code, qty.value);
}

async function complete() {
  if (!sess.value) return;
  const msg = sess.value.diff_lines > 0
    ? `Расхождений: ${sess.value.diff_lines}. Остатки будут скорректированы по факту. Завершить?`
    : 'Расхождений нет. Завершить инвентаризацию?';
  if (!confirm(msg)) return;
  try {
    sess.value = await api.post<Session>(`/inventory/${id}/complete`);
    showToast('Инвентаризация завершена', 'success');
    navigateTo('/modules/inventory');
  } catch (e) {
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  }
}

const active = computed(() => sess.value?.status === 'active');
const diff = (l: Line) => (l.counted_qty == null ? null : l.counted_qty - l.expected_qty);
const onSheetDetect = (code: DecodedCode) => scan(code.text, qty.value);
</script>

<template>
  <div>
    <p v-if="error" class="form-error">{{ error }}</p>
    <div v-else-if="!sess" class="product-loading"><div class="spinner"></div></div>
    <template v-else>
      <div class="page-head">
        <button class="btn-icon" @click="navigateTo('/modules/inventory')"><Icon name="arrow-left" /></button>
        <div style="flex:1;min-width:0">
          <h1>{{ sess.name }}</h1>
          <div class="page-sub">
            Посчитано {{ fmtInt(sess.counted_lines) }} из {{ fmtInt(sess.total_lines) }}
            <template v-if="sess.diff_lines > 0">
              · <span style="color:var(--danger)">{{ fmtInt(sess.diff_lines) }} расх.</span>
            </template>
          </div>
        </div>
        <span class="status-badge" :class="statusClass(sess.status)">{{ statusLabel(sess.status) }}</span>
      </div>

      <section v-if="active" class="card" style="margin-bottom:14px">
        <div class="scan-row" style="margin-bottom:0">
          <input
            v-model="manual" placeholder="Штрихкод или артикул" inputmode="numeric"
            @keydown.enter="onManual"
          />
          <input v-model.number="qty" type="number" min="1" step="1" style="width:72px;flex:none" title="Количество" />
          <button class="btn btn-primary" title="Камера" @click="sheetOpen = true"><Icon name="camera" /></button>
        </div>
        <div class="action-grid">
          <button class="btn btn-secondary" :disabled="!manual.trim() || busy" @click="onManual">
            <Icon name="keyboard" /> Ввести
          </button>
          <button class="btn btn-primary" :disabled="busy" @click="complete">
            <Icon name="circle-check" /> Завершить
          </button>
        </div>
      </section>

      <div class="section-head">
        <h2>Строки · {{ fmtInt(total) }}</h2>
        <div class="segmented">
          <button :class="{ active: mode === 'all' }" @click="setMode('all')">Все</button>
          <button :class="{ active: mode === 'uncounted' }" @click="setMode('uncounted')">Не сочтено</button>
          <button :class="{ active: mode === 'diff' }" @click="setMode('diff')">Расх.</button>
        </div>
      </div>

      <div class="search-row">
        <input v-model="q" placeholder="Поиск: название, артикул, штрихкод" @input="onSearch" />
      </div>

      <section class="card">
        <div class="line-list">
          <div v-for="l in lines" :key="l.id" class="line-item">
            <div class="line-main">
              <div class="line-name">{{ l.name }}</div>
              <div class="line-meta">{{ l.sku }} · учёт {{ fmtQty(l.expected_qty) }} {{ l.unit }}</div>
            </div>
            <span v-if="l.counted_qty == null" class="badge">не сочтено</span>
            <div v-else style="text-align:right">
              <div class="line-qty">{{ fmtQty(l.counted_qty) }} {{ l.unit }}</div>
              <div v-if="diff(l) !== 0" class="line-diff" :class="diff(l)! < 0 ? 'neg' : 'pos'">
                {{ diff(l)! > 0 ? '+' : '−' }}{{ fmtQty(Math.abs(diff(l)!)) }}
              </div>
            </div>
          </div>
          <div v-if="lines.length === 0" class="empty-state">
            <Icon name="folder-open" :size="26" /><p>Пусто</p>
          </div>
        </div>
        <button
          v-if="lines.length < total" class="btn btn-secondary list-more"
          @click="offset += LIMIT; loadLines()"
        >
          Показать ещё ({{ fmtInt(total - lines.length) }})
        </button>
      </section>

      <ScanSheet v-if="sheetOpen" title="Считайте товар" @detect="onSheetDetect" @close="sheetOpen = false" />
    </template>
  </div>
</template>
