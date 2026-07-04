<script setup lang="ts">
import { api, type ApiError } from '~/lib/api';

definePageMeta({ permission: 'admin:users' });

interface UserRow {
  id: number;
  username: string;
  full_name: string;
  is_active: boolean;
  roles: string[];
}
interface Role {
  id: number;
  key: string;
  name: string;
}

const users = ref<UserRow[]>([]);
const roles = ref<Role[]>([]);
const modal = ref<any>(null);
const resetUser = ref<UserRow | null>(null);
const form = ref<any>({});
const newPassword = ref('');
const error = ref('');
const saving = ref(false);

async function load() {
  const [u, r] = await Promise.all([api.get<UserRow[]>('/admin/users'), api.get<Role[]>('/admin/roles')]);
  users.value = u;
  roles.value = r;
}
onMounted(load);

function openCreate() {
  error.value = '';
  form.value = { username: '', full_name: '', password: '', role_ids: [] };
  modal.value = {};
}
function openEdit(u: UserRow) {
  error.value = '';
  form.value = {
    full_name: u.full_name,
    is_active: u.is_active,
    role_ids: roles.value.filter((r) => u.roles.includes(r.key)).map((r) => r.id),
  };
  modal.value = { id: u.id };
}
function openReset(u: UserRow) {
  error.value = '';
  newPassword.value = '';
  resetUser.value = u;
}
function toggleRole(id: number) {
  const set = form.value.role_ids as number[];
  form.value.role_ids = set.includes(id) ? set.filter((x) => x !== id) : [...set, id];
}

async function save() {
  saving.value = true;
  error.value = '';
  try {
    if (modal.value.id) {
      await api.patch(`/admin/users/${modal.value.id}`, {
        full_name: form.value.full_name,
        is_active: form.value.is_active,
        role_ids: form.value.role_ids,
      });
    } else {
      await api.post('/admin/users', form.value);
    }
    modal.value = null;
    await load();
  } catch (e) {
    error.value = (e as ApiError).detail || 'Ошибка сохранения';
  } finally {
    saving.value = false;
  }
}

async function doReset() {
  error.value = '';
  try {
    await api.post(`/admin/users/${resetUser.value!.id}/reset-password`, { password: newPassword.value });
    resetUser.value = null;
  } catch (e) {
    error.value = (e as ApiError).detail || 'Ошибка';
  }
}
</script>

<template>
  <div class="admin-page">
    <div class="card-header">
      <div class="header-left">
        <button class="btn-icon" title="К администрированию" @click="navigateTo('/admin')"><Icon name="arrow-left" /></button>
        <h2><Icon name="users" /> Пользователи</h2>
      </div>
      <button class="btn btn-primary" @click="openCreate"><Icon name="user-plus" /> Добавить</button>
    </div>

    <div class="card table-card">
      <table class="data-table">
        <thead>
          <tr><th>Логин</th><th>ФИО</th><th>Роли</th><th>Статус</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="u in users" :key="u.id" :class="{ inactive: !u.is_active }">
            <td class="mono">{{ u.username }}</td>
            <td>{{ u.full_name || '—' }}</td>
            <td>
              <span v-for="r in u.roles" :key="r" class="chip">{{ r }}</span>
              <span v-if="!u.roles.length" class="muted">—</span>
            </td>
            <td>
              <span :class="['badge', u.is_active ? 'badge-success' : 'badge-danger']">
                {{ u.is_active ? 'активен' : 'отключён' }}
              </span>
            </td>
            <td class="row-actions">
              <button class="btn-icon" title="Редактировать" @click="openEdit(u)"><Icon name="pencil" /></button>
              <button class="btn-icon" title="Сбросить пароль" @click="openReset(u)"><Icon name="key-round" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modal" class="modal-overlay" @click.self="modal = null">
      <form class="card modal-form" @submit.prevent="save">
        <h3>{{ modal.id ? 'Редактирование' : 'Новый пользователь' }}</h3>
        <label v-if="!modal.id" class="field"><span>Логин</span><input v-model="form.username" required minlength="3" /></label>
        <label class="field"><span>ФИО</span><input v-model="form.full_name" /></label>
        <label v-if="!modal.id" class="field"><span>Пароль</span><input v-model="form.password" type="text" required minlength="6" /></label>
        <label v-if="modal.id" class="field check"><input v-model="form.is_active" type="checkbox" /> <span>Активен</span></label>
        <div class="field">
          <span>Роли</span>
          <div class="checkbox-list">
            <label v-for="r in roles" :key="r.id" class="check">
              <input type="checkbox" :checked="form.role_ids.includes(r.id)" @change="toggleRole(r.id)" /> <span>{{ r.name }}</span>
            </label>
          </div>
        </div>
        <p v-if="error" class="form-error">{{ error }}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" @click="modal = null">Отмена</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">Сохранить</button>
        </div>
      </form>
    </div>

    <div v-if="resetUser" class="modal-overlay" @click.self="resetUser = null">
      <form class="card modal-form" @submit.prevent="doReset">
        <h3>Сброс пароля: {{ resetUser.username }}</h3>
        <label class="field"><span>Новый пароль</span><input v-model="newPassword" type="text" required minlength="6" /></label>
        <p v-if="error" class="form-error">{{ error }}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" @click="resetUser = null">Отмена</button>
          <button type="submit" class="btn btn-primary">Применить</button>
        </div>
      </form>
    </div>
  </div>
</template>
