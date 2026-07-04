<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';

definePageMeta({ permission: 'admin:roles' });

interface Role {
  id: number;
  key: string;
  name: string;
  description: string;
  is_system: boolean;
  permissions: string[];
}
interface Permission {
  key: string;
  description: string;
}

const roles = ref<Role[]>([]);
const permissions = ref<Permission[]>([]);
const modal = ref<any>(null);
const form = ref<any>({});
const error = ref('');
const saving = ref(false);

async function load() {
  const [r, p] = await Promise.all([api.get<Role[]>('/admin/roles'), api.get<Permission[]>('/admin/permissions')]);
  roles.value = r;
  permissions.value = p;
}
onMounted(load);

function openCreate() {
  error.value = '';
  form.value = { key: '', name: '', description: '', permissions: [] };
  modal.value = {};
}
function openEdit(r: Role) {
  error.value = '';
  form.value = { key: r.key, name: r.name, description: r.description, permissions: [...r.permissions] };
  modal.value = { id: r.id, is_system: r.is_system };
}
function togglePerm(key: string) {
  const set = form.value.permissions as string[];
  form.value.permissions = set.includes(key) ? set.filter((x) => x !== key) : [...set, key];
}

async function save() {
  saving.value = true;
  error.value = '';
  try {
    if (modal.value.id) {
      await api.patch(`/admin/roles/${modal.value.id}`, {
        name: form.value.name,
        description: form.value.description,
        permissions: modal.value.is_system ? undefined : form.value.permissions,
      });
    } else {
      await api.post('/admin/roles', form.value);
    }
    modal.value = null;
    await load();
  } catch (e) {
    error.value = (e as ApiError).detail || 'Ошибка сохранения';
  } finally {
    saving.value = false;
  }
}

async function remove(r: Role) {
  if (!confirm(`Удалить роль «${r.name}»?`)) return;
  try {
    await api.delete(`/admin/roles/${r.id}`);
    await load();
  } catch (e) {
    alert((e as ApiError).detail || 'Ошибка удаления');
  }
}
</script>

<template>
  <div class="admin-page">
    <div class="card-header">
      <div class="header-left">
        <button class="btn-icon" title="К администрированию" @click="navigateTo('/admin')"><Icon name="arrow-left" /></button>
        <h2><Icon name="shield" /> Роли</h2>
      </div>
      <button class="btn btn-primary" @click="openCreate"><Icon name="plus" /> Добавить</button>
    </div>

    <div class="card table-card">
      <table class="data-table">
        <thead>
          <tr><th>Ключ</th><th>Название</th><th>Права</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="r in roles" :key="r.id">
            <td class="mono">{{ r.key }} <span v-if="r.is_system" class="badge">система</span></td>
            <td>{{ r.name }}</td>
            <td>
              <span v-for="p in r.permissions" :key="p" class="chip">{{ p }}</span>
              <span v-if="!r.permissions.length" class="muted">—</span>
            </td>
            <td class="row-actions">
              <button class="btn-icon" title="Редактировать" @click="openEdit(r)"><Icon name="pencil" /></button>
              <button v-if="!r.is_system" class="btn-icon" title="Удалить" @click="remove(r)"><Icon name="trash-2" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modal" class="modal-overlay" @click.self="modal = null">
      <form class="card modal-form" @submit.prevent="save">
        <h3>{{ modal.id ? 'Редактирование роли' : 'Новая роль' }}</h3>
        <label v-if="!modal.id" class="field"><span>Ключ</span><input v-model="form.key" required pattern="[a-z0-9_:-]+" /></label>
        <label class="field"><span>Название</span><input v-model="form.name" required /></label>
        <label class="field"><span>Описание</span><input v-model="form.description" /></label>
        <div class="field">
          <span>Права</span>
          <div class="checkbox-list">
            <label v-for="p in permissions" :key="p.key" class="check" :class="{ disabled: modal.is_system }">
              <input type="checkbox" :checked="form.permissions.includes(p.key)" :disabled="modal.is_system" @change="togglePerm(p.key)" />
              <span>{{ p.description }} <code>{{ p.key }}</code></span>
            </label>
          </div>
          <p v-if="modal.is_system" class="muted">Права системной роли изменять нельзя.</p>
        </div>
        <p v-if="error" class="form-error">{{ error }}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" @click="modal = null">Отмена</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">Сохранить</button>
        </div>
      </form>
    </div>
  </div>
</template>
