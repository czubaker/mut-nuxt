// Offline product catalog: the full nomenclature lives in IndexedDB so a scan
// resolves instantly and without network — the core "weak warehouse Wi-Fi"
// feature. Synced from /api/catalog (delta via ?since=) after login and on
// regaining connectivity.

import { api } from '../api';
import { openDB, reqAsPromise } from './idb';

export interface CatalogProduct {
  id: number; sku: string; barcode: string; name: string;
  unit: string; price: number; updated_at: string;
}

async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await openDB();
  return reqAsPromise(db.transaction('meta').objectStore('meta').get(key)) as Promise<T | undefined>;
}

async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  return new Promise((res, rej) => {
    const t = db.transaction('meta', 'readwrite');
    t.objectStore('meta').put(value, key);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

let syncing = false;

// syncCatalog pulls new/changed products. Cheap when nothing changed.
export async function syncCatalog(): Promise<number> {
  if (syncing) return 0;
  syncing = true;
  try {
    const since = await getMeta<string>('catalog_since');
    const data = await api.get<{ products: CatalogProduct[]; server_time: string }>(
      '/catalog', since ? { since } : undefined,
    );
    const products = data.products || [];
    if (products.length) {
      const db = await openDB();
      await new Promise<void>((res, rej) => {
        const t = db.transaction('catalog', 'readwrite');
        const store = t.objectStore('catalog');
        for (const p of products) store.put(p);
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
      });
    }
    await setMeta('catalog_since', data.server_time);
    return products.length;
  } finally {
    syncing = false;
  }
}

// lookupLocal resolves a scanned code from the offline catalog (barcode → sku).
export async function lookupLocal(code: string): Promise<CatalogProduct | undefined> {
  const db = await openDB();
  const store = db.transaction('catalog').objectStore('catalog');
  const byBarcode = await reqAsPromise(store.index('barcode').get(code));
  if (byBarcode) return byBarcode as CatalogProduct;
  return reqAsPromise(store.index('sku').get(code)) as Promise<CatalogProduct | undefined>;
}

export async function catalogInfo(): Promise<{ count: number; since: string | null }> {
  const db = await openDB();
  const count = await reqAsPromise(db.transaction('catalog').objectStore('catalog').count());
  const since = await getMeta<string>('catalog_since');
  return { count, since: since ?? null };
}
