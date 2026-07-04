import type { H3Event } from 'h3';
import { apiError } from './auth';

export function requireWarehouseId(event: H3Event): number {
  const id = Number(getQuery(event).warehouse_id);
  if (!Number.isInteger(id) || id <= 0) throw apiError(400, 'Не указан склад (warehouse_id)');
  return id;
}

export function requireIdParam(event: H3Event): number {
  const id = Number(getRouterParam(event, 'id'));
  if (!Number.isInteger(id) || id <= 0) throw apiError(400, 'Некорректный идентификатор');
  return id;
}

export interface ScanBody { barcode: string; qty: number }

export async function readScanBody(event: H3Event): Promise<ScanBody> {
  const body = await readBody(event).catch(() => null);
  const barcode = String(body?.barcode ?? '').trim();
  if (!barcode) throw apiError(400, 'Не указан штрихкод');
  const qty = Number(body?.qty ?? 1) || 1;
  return { barcode, qty };
}

export function clampLimit(v: unknown, def: number, max: number): number {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : def;
}
