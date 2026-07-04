import { defineStore } from 'pinia';
import { api, setCsrf, type ApiError } from '~/lib/api';

export interface Module {
  key: string;
  name: string;
  icon: string;
  route: string;
  permission: string;
}
export interface User {
  id: number;
  username: string;
  full_name: string;
  roles: string[];
  permissions: string[];
  modules: Module[];
  csrf_token: string;
}

export const useAuthStore = defineStore('auth', {
  state: () => ({ user: null as User | null, ready: false }),
  getters: {
    isAuthenticated: (s) => !!s.user,
    modules: (s) => s.user?.modules ?? [],
    isAdmin: (s) =>
      !!s.user && (s.user.permissions.includes('admin:users') || s.user.permissions.includes('admin:roles')),
    can: (s) => (permission: string) => !!s.user && s.user.permissions.includes(permission),
  },
  actions: {
    apply(user: User | null) {
      this.user = user;
      this.ready = true;
      setCsrf(user?.csrf_token ?? null);
    },
    async fetchMe() {
      try {
        this.apply(await api.get<User>('/auth/me'));
      } catch {
        this.apply(null);
      }
    },
    async login(username: string, password: string) {
      this.apply(await api.post<User>('/auth/login', { username, password }));
    },
    async logout() {
      try {
        await api.post('/auth/logout');
      } finally {
        this.apply(null);
      }
    },
  },
});
