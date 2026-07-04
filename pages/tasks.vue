<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';
import { useWarehouseStore } from '~/stores/warehouse';
import { fmtDateTime } from '~/lib/format';

interface Task {
  id: number; title: string; kind: string; status: string;
  created_at: string; done_at: string | null;
}

const wh = useWarehouseStore();
const { openTasks } = useNotify();
const { showToast } = useToast();

const tasks = ref<Task[] | null>(null);
const error = ref('');
const newTitle = ref('');
const adding = ref(false);

async function load() {
  if (!wh.selectedId) return;
  error.value = '';
  try {
    tasks.value = await api.get<Task[]>('/tasks', { warehouse_id: wh.selectedId });
    openTasks.value = tasks.value.filter((t) => t.status === 'open').length;
  } catch (e) {
    error.value = (e as ApiError).detail || 'Не удалось загрузить';
    tasks.value = [];
  }
}

watch(() => wh.selectedId, load, { immediate: true });

async function complete(t: Task) {
  if (t.status !== 'open') return;
  try {
    const updated = await api.post<Task>(`/tasks/${t.id}/complete`);
    tasks.value = tasks.value!.map((x) => (x.id === t.id ? updated : x));
    openTasks.value = Math.max(0, openTasks.value - 1);
  } catch (e) {
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  }
}

async function add() {
  const title = newTitle.value.trim();
  if (!title) return;
  adding.value = true;
  try {
    const t = await api.post<Task>('/tasks', { warehouse_id: wh.selectedId, title, kind: 'other' });
    tasks.value = [t, ...(tasks.value || [])];
    openTasks.value += 1;
    newTitle.value = '';
  } catch (e) {
    showToast((e as ApiError).detail || 'Ошибка', 'error');
  } finally {
    adding.value = false;
  }
}

const kindIcons: Record<string, string> = {
  receiving: 'package-plus', shipping: 'truck', inventory: 'clipboard-check', other: 'list-todo',
};
</script>

<template>
  <div>
    <div class="page-head">
      <button class="btn-icon" @click="navigateTo('/')"><Icon name="arrow-left" /></button>
      <h1><Icon name="list-todo" :size="22" /> Задачи</h1>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <div class="scan-row">
      <input
        v-model="newTitle" placeholder="Новая задача…" style="font-family: var(--font-sans)"
        @keydown.enter="add"
      />
      <button class="btn btn-primary" :disabled="!newTitle.trim() || adding" @click="add">
        <Icon name="plus" />
      </button>
    </div>

    <div v-if="tasks === null" class="product-loading"><div class="spinner"></div></div>
    <div v-else-if="tasks.length === 0" class="empty-state card">
      <Icon name="circle-check" :size="30" /><p>Задач нет</p>
    </div>
    <div v-else class="task-list">
      <div v-for="t in tasks" :key="t.id" class="task-item card" :class="{ done: t.status === 'done' }">
        <button class="task-check" title="Выполнить" @click="complete(t)">
          <Icon name="check" :size="15" />
        </button>
        <div class="task-main">
          <div class="task-title">{{ t.title }}</div>
          <div class="task-meta">
            {{ fmtDateTime(t.created_at) }}{{ t.done_at ? ` → ${fmtDateTime(t.done_at)}` : '' }}
          </div>
        </div>
        <Icon :name="kindIcons[t.kind] || 'list-todo'" :size="17" />
      </div>
    </div>
  </div>
</template>
