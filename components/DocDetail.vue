<script setup lang="ts">
// Shared document screen (receiving / shipping): scan into the document by
// camera or manual entry, watch line progress, complete the document.
import { api, type ApiError } from '~/lib/api';
import { fmtQty, statusLabel, statusClass } from '~/lib/format';
import type { DecodedCode } from '~/lib/scanner/engine';

const props = defineProps<{
  base: 'receiving' | 'shipping';
  id: string | number;
  qtyWord: string; // 'Принято' | 'Набрано'
  contractorLabel: string; // 'Поставщик' | 'Получатель'
}>();

interface Line {
  id: number; sku: string; barcode: string; name: string; unit: string;
  expected_qty: number; actual_qty: number;
}
interface DocT {
  id: number; number: string; contractor: string; status: string;
  line_count: number; expected_qty: number; actual_qty: number; lines?: Line[];
}

const { showToast } = useToast();
const doc = ref<DocT | null>(null);
const error = ref('');
const manual = ref('');
const qty = ref(1);
const sheetOpen = ref(false);
const hitLine = ref(0);
const busy = ref(false);

onMounted(load);

async function load() {
  try {
    doc.value = await api.get<DocT>(`/${props.base}/${props.id}`);
  } catch (e) {
    error.value = (e as ApiError).detail || 'Документ не найден';
  }
}

async function scan(code: string) {
  if (busy.value || !code) return;
  busy.value = true;
  try {
    const res = await api.post<{ doc: DocT; line_id: number }>(
      `/${props.base}/${props.id}/scan`, { barcode: code, qty: Number(qty.value) || 1 },
    );
    doc.value = res.doc;
    hitLine.value = res.line_id;
    setTimeout(() => (hitLine.value = 0), 900);
    const line = res.doc.lines?.find((l) => l.id === res.line_id);
    if (line) showToast(`+${fmtQty(Number(qty.value) || 1)} · ${line.name}`, 'success', 1800);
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
  scan(code);
}

async function complete() {
  if (!doc.value) return;
  const incomplete = doc.value.actual_qty < doc.value.expected_qty;
  const msg = incomplete
    ? `${props.qtyWord} ${fmtQty(doc.value.actual_qty)} из ${fmtQty(doc.value.expected_qty)}. Завершить документ с недобором?`
    : 'Завершить документ?';
  if (!confirm(msg)) return;
  try {
    doc.value = await api.post<DocT>(`/${props.base}/${props.id}/complete`);
    showToast('Документ завершён', 'success');
    navigateTo(`/modules/${props.base}`);
  } catch (e) {
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  }
}

const done = computed(() => doc.value?.status === 'done');
const pct = computed(() =>
  doc.value?.expected_qty
    ? Math.min(100, Math.round((doc.value.actual_qty / doc.value.expected_qty) * 100))
    : 0,
);

function onSheetDetect(code: DecodedCode) {
  scan(code.text);
}
</script>

<template>
  <div>
    <p v-if="error" class="form-error">{{ error }}</p>
    <div v-else-if="!doc" class="product-loading"><div class="spinner"></div></div>
    <template v-else>
      <div class="page-head">
        <button class="btn-icon" @click="navigateTo(`/modules/${base}`)"><Icon name="arrow-left" /></button>
        <div style="flex:1;min-width:0">
          <h1 class="mono">{{ doc.number }}</h1>
          <div class="page-sub">{{ contractorLabel }}: {{ doc.contractor }}</div>
        </div>
        <span class="status-badge" :class="statusClass(doc.status)">{{ statusLabel(doc.status) }}</span>
      </div>

      <section class="card">
        <div class="card-header">
          <h3><Icon name="scan-barcode" /> Сканирование</h3>
          <span class="badge">{{ qtyWord }}: {{ fmtQty(doc.actual_qty) }} / {{ fmtQty(doc.expected_qty) }}</span>
        </div>
        <div class="progress" :class="{ full: pct >= 100 }" style="margin-bottom:14px">
          <i :style="{ width: pct + '%' }"></i>
        </div>

        <template v-if="!done">
          <div class="scan-row">
            <input
              v-model="manual" placeholder="Штрихкод или артикул" inputmode="numeric"
              @keydown.enter="onManual"
            />
            <input v-model.number="qty" type="number" min="1" step="1" style="width:72px;flex:none" title="Количество" />
            <button class="btn btn-primary" title="Камера" @click="sheetOpen = true">
              <Icon name="camera" />
            </button>
          </div>
          <div class="action-grid">
            <button class="btn btn-secondary" :disabled="!manual.trim() || busy" @click="onManual">
              <Icon name="keyboard" /> Ввести вручную
            </button>
            <button class="btn btn-primary" :disabled="busy" @click="complete">
              <Icon name="circle-check" /> Завершить
            </button>
          </div>
        </template>
      </section>

      <section class="card" style="margin-top:14px">
        <div class="card-header"><h3><Icon name="clipboard-list" /> Строки · {{ doc.line_count }}</h3></div>
        <div class="line-list">
          <div
            v-for="l in doc.lines || []" :key="l.id"
            class="line-item"
            :class="{
              done: l.actual_qty >= l.expected_qty && l.expected_qty > 0,
              over: l.actual_qty > l.expected_qty,
              hit: hitLine === l.id,
            }"
          >
            <div class="line-main">
              <div class="line-name">{{ l.name }}</div>
              <div class="line-meta">{{ l.sku }} · {{ l.barcode }}</div>
            </div>
            <div class="line-qty">
              {{ fmtQty(l.actual_qty) }} <span class="of">/ {{ fmtQty(l.expected_qty) }} {{ l.unit }}</span>
            </div>
          </div>
        </div>
      </section>

      <ScanSheet v-if="sheetOpen" title="Сканируйте товар" @detect="onSheetDetect" @close="sheetOpen = false" />
    </template>
  </div>
</template>
