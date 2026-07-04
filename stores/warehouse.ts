// Selected warehouse: global, persisted per device, drives every module screen.

import { defineStore } from 'pinia';
import { api } from '~/lib/api';

const KEY = 'mut.warehouse';

export interface Warehouse { id: number; code: string; name: string }

export const useWarehouseStore = defineStore('warehouse', {
  state: () => ({
    list: [] as Warehouse[],
    selectedId: Number(localStorage.getItem(KEY)) || 0,
  }),
  getters: {
    current: (s) => s.list.find((w) => w.id === s.selectedId) ?? null,
  },
  actions: {
    select(id: number) {
      this.selectedId = id;
      localStorage.setItem(KEY, String(id));
    },
    async load() {
      this.list = await api.get<Warehouse[]>('/warehouses');
      if (!this.list.some((w) => w.id === this.selectedId)) {
        this.select(this.list[0]?.id ?? 0);
      }
    },
  },
});
