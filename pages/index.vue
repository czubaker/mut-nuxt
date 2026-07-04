<script setup lang="ts">
// Главный экран по макету: смена, KPI, модули с бейджами и переключателем
// вида (сетка / список / задачи).
import { api, type ApiError } from '~/lib/api';
import { useAuthStore } from '~/stores/auth';
import { useWarehouseStore } from '~/stores/warehouse';
import { fmtQty, fmtInt, fmtDateTime } from '~/lib/format';

const VIEW_KEY = 'mut.dashview';

interface Dash {
  shift: { label: string; date_label: string; user_name: string };
  kpis: { received_today: number; shipped_today: number; discrepancies: number; open_tasks: number };
  modules: Array<{ key: string; name: string; icon: string; route: string; badge: string }>;
}
interface Task { id: number; title: string; created_at: string }

const auth = useAuthStore();
const wh = useWarehouseStore();
const { openTasks } = useNotify();
const { showToast } = useToast();

const data = ref<Dash | null>(null);
const error = ref('');
const view = ref(localStorage.getItem(VIEW_KEY) || 'grid'); // grid | list | tasks
const tasks = ref<Task[] | null>(null);
const online = ref(navigator.onLine);

onMounted(() => {
  const on = () => (online.value = true);
  const off = () => (online.value = false);
  window.addEventListener('online', on);
  window.addEventListener('offline', off);
  onUnmounted(() => {
    window.removeEventListener('online', on);
    window.removeEventListener('offline', off);
  });
});

async function load() {
  if (!wh.selectedId) return;
  error.value = '';
  try {
    data.value = await api.get<Dash>('/dashboard', { warehouse_id: wh.selectedId });
    openTasks.value = data.value.kpis.open_tasks;
    if (view.value === 'tasks') loadTasks();
  } catch (e) {
    error.value = (e as ApiError).detail || 'Нет связи с сервером';
  }
}

async function loadTasks() {
  try {
    tasks.value = await api.get<Task[]>('/tasks', { warehouse_id: wh.selectedId, status: 'open' });
  } catch {
    tasks.value = [];
  }
}

watch(() => wh.selectedId, load, { immediate: true });

function setView(v: string) {
  view.value = v;
  localStorage.setItem(VIEW_KEY, v);
  if (v === 'tasks' && !tasks.value) loadTasks();
}

async function completeTask(t: Task) {
  try {
    await api.post(`/tasks/${t.id}/complete`);
    tasks.value = tasks.value!.filter((x) => x.id !== t.id);
    openTasks.value = Math.max(0, openTasks.value - 1);
    if (data.value) data.value.kpis.open_tasks = Math.max(0, data.value.kpis.open_tasks - 1);
    showToast('Задача выполнена', 'success', 1600);
  } catch (e) {
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  }
}

const kpiDefs = [
  { key: 'received_today', label: 'Принято сегодня', unit: 'ед.', cls: '', qty: true },
  { key: 'shipped_today', label: 'Отгружено', unit: 'ед.', cls: '', qty: true },
  { key: 'discrepancies', label: 'Расхождения', unit: '', cls: 'kpi-danger', qty: false },
  { key: 'open_tasks', label: 'Активные задачи', unit: '', cls: 'kpi-accent', qty: false },
] as const;
</script>

<template>
  <div class="dashboard">
    <p v-if="error" class="form-error">{{ error }}</p>

    <div v-if="!data" class="product-loading"><div class="spinner"></div></div>
    <template v-else>
      <div class="shift-head">
        <h1>{{ data.shift.label }}</h1>
        <div class="shift-sub">
          {{ data.shift.date_label }} · {{ data.shift.user_name }}
          <span v-if="!online" class="offline-chip" style="margin-left:8px">
            <Icon name="wifi-off" :size="13" /> офлайн
          </span>
        </div>
      </div>

      <div class="kpi-grid">
        <div v-for="k in kpiDefs" :key="k.key" class="kpi-card card" :class="k.cls">
          <span class="kpi-label">{{ k.label }}</span>
          <span class="kpi-value">
            {{ k.qty ? fmtQty(data.kpis[k.key]) : fmtInt(data.kpis[k.key]) }}
            <span v-if="k.unit" class="kpi-unit">{{ k.unit }}</span>
          </span>
        </div>
      </div>

      <div class="section-head">
        <h2>Модули</h2>
        <div class="segmented">
          <button :class="{ active: view === 'grid' }" title="Сетка" @click="setView('grid')">
            <Icon name="grid-2x2" :size="16" />
          </button>
          <button :class="{ active: view === 'list' }" title="Список" @click="setView('list')">
            <Icon name="layout-list" :size="16" />
          </button>
          <button :class="{ active: view === 'tasks' }" title="Задачи" @click="setView('tasks')">
            <Icon name="list-todo" :size="16" />
          </button>
        </div>
      </div>

      <template v-if="view === 'tasks'">
        <div v-if="!tasks" class="product-loading"><div class="spinner"></div></div>
        <div v-else-if="tasks.length === 0" class="empty-state card">
          <Icon name="circle-check" :size="30" /><p>Открытых задач нет</p>
        </div>
        <template v-else>
          <div class="task-list">
            <div v-for="t in tasks.slice(0, 8)" :key="t.id" class="task-item card">
              <button class="task-check" title="Выполнить" @click="completeTask(t)">
                <Icon name="check" :size="15" />
              </button>
              <div class="task-main">
                <div class="task-title">{{ t.title }}</div>
                <div class="task-meta">{{ fmtDateTime(t.created_at) }}</div>
              </div>
            </div>
          </div>
          <button v-if="tasks.length > 8" class="btn btn-secondary list-more" @click="navigateTo('/tasks')">
            Все задачи ({{ tasks.length }})
          </button>
        </template>
      </template>

      <div v-else-if="view === 'list'" class="mod-list">
        <div
          v-for="m in data.modules" :key="m.key"
          class="mod-row card" role="button" tabindex="0"
          @click="navigateTo(m.route)" @keydown.enter="navigateTo(m.route)"
        >
          <div class="mod-ico"><Icon :name="m.icon" :size="21" /></div>
          <div class="mod-main">
            <div class="mod-name">{{ m.name }}</div>
            <div class="mod-badge">{{ m.badge }}</div>
          </div>
          <Icon name="chevron-right" :size="18" />
        </div>
        <div
          v-if="auth.isAdmin" class="mod-row card" role="button" tabindex="0"
          @click="navigateTo('/admin')" @keydown.enter="navigateTo('/admin')"
        >
          <div class="mod-ico"><Icon name="shield" :size="21" /></div>
          <div class="mod-main">
            <div class="mod-name">Администрирование</div>
            <div class="mod-badge">пользователи · роли · модули</div>
          </div>
          <Icon name="chevron-right" :size="18" />
        </div>
      </div>

      <template v-else>
        <div class="mod-grid">
          <div
            v-for="m in data.modules" :key="m.key"
            class="mod-tile card" role="button" tabindex="0"
            @click="navigateTo(m.route)" @keydown.enter="navigateTo(m.route)"
          >
            <span class="mod-arrow"><Icon name="chevron-right" :size="17" /></span>
            <div class="mod-ico"><Icon :name="m.icon" :size="23" /></div>
            <div>
              <div class="mod-name">{{ m.name }}</div>
              <div class="mod-badge">{{ m.badge }}</div>
            </div>
          </div>
          <div
            v-if="auth.isAdmin" class="mod-tile card" role="button" tabindex="0"
            @click="navigateTo('/admin')" @keydown.enter="navigateTo('/admin')"
          >
            <span class="mod-arrow"><Icon name="chevron-right" :size="17" /></span>
            <div class="mod-ico"><Icon name="shield" :size="23" /></div>
            <div>
              <div class="mod-name">Админка</div>
              <div class="mod-badge">настройки</div>
            </div>
          </div>
        </div>
        <div v-if="data.modules.length === 0 && !auth.isAdmin" class="empty-state card">
          <Icon name="folder-open" :size="30" />
          <p>Вам не назначено ни одного модуля. Обратитесь к администратору.</p>
        </div>
      </template>
    </template>
  </div>
</template>
