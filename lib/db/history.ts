// Scan history persisted in IndexedDB (per device). Shares the connection
// with the offline catalog (see idb.ts).

import { openDB, tx, reqAsPromise } from './idb';

export interface HistoryItem { id: number; text: string; type: string; time: string }

export async function allHistory(): Promise<HistoryItem[]> {
  const db = await openDB();
  const items = await reqAsPromise(db.transaction('history').objectStore('history').getAll());
  return (items as HistoryItem[]).sort((a, b) => b.id - a.id);
}

export const addHistory = (item: HistoryItem) => tx('history', 'readwrite', (s) => s.put(item));
export const deleteHistory = (id: number) => tx('history', 'readwrite', (s) => s.delete(id));
export const clearHistory = () => tx('history', 'readwrite', (s) => s.clear());
