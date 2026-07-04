// Warehouse domain: products, stock ledger, receiving, shipping, inventory,
// tasks, journal. Every quantity change runs inside one transaction that
// updates the line, writes a stock_movements row and the materialized stock —
// so KPIs, reports and остатки never disagree. SQL идентичен проекту A.

import type { PoolClient } from 'pg';
import { usePool } from './db';
import { apiError } from './auth';
import { DEMO_SEED_SQL } from '../db/demoseed';

// --- Types -------------------------------------------------------------------

export interface Warehouse { id: number; code: string; name: string }
export interface Product {
  id: number; sku: string; barcode: string; name: string;
  unit: string; price: number; updated_at: string;
}
export interface DocLine {
  id: number; product_id: number; sku: string; barcode: string; name: string;
  unit: string; expected_qty: number; actual_qty: number;
}
export interface Doc {
  id: number; number: string; warehouse_id: number; contractor: string;
  status: string; created_at: string; completed_at: string | null;
  line_count: number; expected_qty: number; actual_qty: number; lines?: DocLine[];
}

const q = (text: string, params: unknown[] = []) => usePool().query(text, params);

async function inTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await usePool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// --- Demo seed -----------------------------------------------------------------

export async function seedDemoData(): Promise<boolean> {
  const { rows } = await q('SELECT count(*)::int AS n FROM products');
  if (rows[0].n > 0) return false;
  await q(DEMO_SEED_SQL);
  return true;
}

// --- Warehouses, dashboard --------------------------------------------------------

export async function listWarehouses(): Promise<Warehouse[]> {
  return (await q('SELECT id, code, name FROM warehouses WHERE is_active ORDER BY id')).rows;
}

export async function getWarehouse(id: number): Promise<Warehouse | null> {
  const { rows } = await q('SELECT id, code, name FROM warehouses WHERE id = $1 AND is_active', [id]);
  return rows[0] ?? null;
}

export async function dashboardKPIs(whId: number) {
  const { rows } = await q(
    `SELECT
       COALESCE((SELECT sum(qty)::float8 FROM stock_movements
                 WHERE warehouse_id=$1 AND kind='receiving' AND ts >= date_trunc('day', now())), 0) AS received_today,
       COALESCE((SELECT -sum(qty)::float8 FROM stock_movements
                 WHERE warehouse_id=$1 AND kind='shipping' AND ts >= date_trunc('day', now())), 0) AS shipped_today,
       (SELECT count(*)::int FROM inventory_lines il
          JOIN inventory_sessions se ON se.id = il.session_id
         WHERE se.warehouse_id=$1 AND se.status='active'
           AND il.counted_qty IS NOT NULL AND il.counted_qty <> il.expected_qty) AS discrepancies,
       (SELECT count(*)::int FROM tasks WHERE warehouse_id=$1 AND status='open') AS open_tasks`,
    [whId],
  );
  return rows[0];
}

export async function moduleBadgeCounts(whId: number) {
  const { rows } = await q(
    `SELECT
       (SELECT count(*)::int FROM receiving_docs    WHERE warehouse_id=$1 AND status <> 'done') AS pending_receivings,
       (SELECT count(*)::int FROM shipping_orders   WHERE warehouse_id=$1 AND status <> 'done') AS open_orders,
       (SELECT count(*)::int FROM inventory_sessions WHERE warehouse_id=$1 AND status='active') AS active_inventories,
       (SELECT count(*)::int FROM products) AS product_count`,
    [whId],
  );
  return rows[0];
}

// --- Module switches ---------------------------------------------------------------

export async function enabledModules(): Promise<Record<string, boolean>> {
  const { rows } = await q('SELECT key, enabled FROM modules');
  return Object.fromEntries(rows.map((r: any) => [r.key, r.enabled]));
}

export async function setModuleEnabled(key: string, enabled: boolean) {
  await q(
    `INSERT INTO modules (key, enabled) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled`,
    [key, enabled],
  );
}

// --- Events ---------------------------------------------------------------------------

export async function addEvent(
  userId: number | null, username: string, whId: number | null, kind: string, message: string,
) {
  // Journal writes must never fail the business operation.
  await q(
    'INSERT INTO events (user_id, username, warehouse_id, kind, message) VALUES ($1, $2, $3, $4, $5)',
    [userId, username, whId, kind, message],
  ).catch(() => {});
}

export async function listEvents(limit: number, offset: number) {
  const { rows } = await q(
    `SELECT id, ts, username, warehouse_id, kind, message, count(*) OVER()::int AS total
     FROM events ORDER BY ts DESC, id DESC LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  const total = rows[0]?.total ?? 0;
  return { events: rows.map(({ total: _t, ...e }: any) => e), total };
}

// --- Tasks -----------------------------------------------------------------------------

export async function listTasks(whId: number, status: string) {
  return (
    await q(
      `SELECT id, warehouse_id, title, kind, status, created_at, done_at
       FROM tasks WHERE warehouse_id = $1 AND ($2 = '' OR status = $2)
       ORDER BY (status <> 'open'), created_at ASC LIMIT 200`,
      [whId, status],
    )
  ).rows;
}

export async function createTask(whId: number, title: string, kind: string) {
  const { rows } = await q(
    `INSERT INTO tasks (warehouse_id, title, kind) VALUES ($1, $2, $3)
     RETURNING id, warehouse_id, title, kind, status, created_at, done_at`,
    [whId, title, kind],
  );
  return rows[0];
}

export async function completeTask(id: number) {
  const { rows } = await q(
    `UPDATE tasks SET status = 'done', done_at = now()
     WHERE id = $1 AND status = 'open'
     RETURNING id, warehouse_id, title, kind, status, created_at, done_at`,
    [id],
  );
  if (!rows[0]) throw apiError(409, 'Задача не найдена или уже выполнена');
  return rows[0];
}

async function completeTasksByTitle(c: PoolClient, whId: number, needle: string) {
  await c.query(
    `UPDATE tasks SET status='done', done_at=now()
     WHERE warehouse_id = $1 AND status = 'open' AND title ILIKE '%' || $2 || '%'`,
    [whId, needle],
  );
}

// --- Products, каталог, остатки -----------------------------------------------------------

const PRODUCT_COLS = 'id, sku, barcode, name, unit, price::float8 AS price, updated_at';

export async function productByCode(code: string): Promise<Product | null> {
  const { rows } = await q(
    `SELECT ${PRODUCT_COLS} FROM products WHERE barcode = $1 OR sku = $1 LIMIT 1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function productStock(productId: number) {
  return (
    await q(
      `SELECT w.id AS warehouse_id, w.name AS warehouse, COALESCE(st.qty, 0)::float8 AS qty
       FROM warehouses w
       LEFT JOIN stock st ON st.warehouse_id = w.id AND st.product_id = $1
       WHERE w.is_active ORDER BY w.id`,
      [productId],
    )
  ).rows;
}

export async function catalog(since: string | null): Promise<Product[]> {
  return (
    await q(
      `SELECT ${PRODUCT_COLS} FROM products
       WHERE $1::timestamptz IS NULL OR updated_at > $1 ORDER BY id`,
      [since],
    )
  ).rows;
}

export async function stockList(whId: number, query: string, limit: number, offset: number) {
  const { rows } = await q(
    `SELECT p.id, p.sku, p.barcode, p.name, p.unit, p.price::float8 AS price, p.updated_at,
            st.qty::float8 AS qty, count(*) OVER()::int AS total
     FROM stock st JOIN products p ON p.id = st.product_id
     WHERE st.warehouse_id = $1
       AND ($2 = '' OR p.name ILIKE '%' || $2 || '%' OR p.sku ILIKE '%' || $2 || '%' OR p.barcode = $2)
     ORDER BY p.name LIMIT $3 OFFSET $4`,
    [whId, query, limit, offset],
  );
  const total = rows[0]?.total ?? 0;
  return { rows: rows.map(({ total: _t, ...r }: any) => r), total };
}

// --- Receiving & shipping (shared doc shape) ------------------------------------------------

interface DocTables {
  docs: string; lines: string; docFK: string; contractor: string;
  expCol: string; qtyCol: string; kind: string; sign: 1 | -1;
}

const RECEIVING: DocTables = {
  docs: 'receiving_docs', lines: 'receiving_lines', docFK: 'doc_id',
  contractor: 'supplier', expCol: 'expected_qty', qtyCol: 'received_qty', kind: 'receiving', sign: 1,
};
const SHIPPING: DocTables = {
  docs: 'shipping_orders', lines: 'shipping_lines', docFK: 'order_id',
  contractor: 'customer', expCol: 'ordered_qty', qtyCol: 'picked_qty', kind: 'shipping', sign: -1,
};

const fmtQty = (n: number) =>
  String(Number(n.toFixed(3))).replace('.', ',');

async function listDocs(t: DocTables, whId: number): Promise<Doc[]> {
  return (
    await q(
      `SELECT d.id, d.number, d.warehouse_id, d.${t.contractor} AS contractor, d.status,
              d.created_at, d.completed_at,
              count(l.id)::int AS line_count,
              COALESCE(sum(l.${t.expCol}), 0)::float8 AS expected_qty,
              COALESCE(sum(l.${t.qtyCol}), 0)::float8 AS actual_qty
       FROM ${t.docs} d
       LEFT JOIN ${t.lines} l ON l.${t.docFK} = d.id
       WHERE d.warehouse_id = $1
       GROUP BY d.id
       ORDER BY (d.status = 'done'), d.created_at DESC
       LIMIT 100`,
      [whId],
    )
  ).rows;
}

async function getDoc(t: DocTables, id: number): Promise<Doc> {
  const head = await q(
    `SELECT d.id, d.number, d.warehouse_id, d.${t.contractor} AS contractor, d.status,
            d.created_at, d.completed_at
     FROM ${t.docs} d WHERE d.id = $1`,
    [id],
  );
  if (!head.rows[0]) throw apiError(404, 'Документ не найден');
  const doc: Doc = { ...head.rows[0], line_count: 0, expected_qty: 0, actual_qty: 0, lines: [] };

  const lines = await q(
    `SELECT l.id, p.id AS product_id, p.sku, p.barcode, p.name, p.unit,
            l.${t.expCol}::float8 AS expected_qty, l.${t.qtyCol}::float8 AS actual_qty
     FROM ${t.lines} l JOIN products p ON p.id = l.product_id
     WHERE l.${t.docFK} = $1 ORDER BY p.name`,
    [id],
  );
  for (const ln of lines.rows as DocLine[]) {
    doc.lines!.push(ln);
    doc.line_count++;
    doc.expected_qty += ln.expected_qty;
    doc.actual_qty += ln.actual_qty;
  }
  return doc;
}

// Shared "scan a barcode into a document" transaction.
async function docScan(t: DocTables, docId: number, code: string, qty: number, userId: number) {
  if (!(qty > 0)) throw apiError(400, 'Количество должно быть больше нуля');

  const lineId = await inTx(async (c) => {
    const d = await c.query(
      `SELECT warehouse_id, status, number FROM ${t.docs} WHERE id = $1 FOR UPDATE`, [docId]);
    if (!d.rows[0]) throw apiError(404, 'Документ не найден');
    const { warehouse_id: whId, status, number } = d.rows[0];
    if (status === 'done') throw apiError(409, 'Документ уже завершён');

    const p = await c.query(
      `SELECT ${PRODUCT_COLS} FROM products WHERE barcode = $1 OR sku = $1 LIMIT 1`, [code]);
    if (!p.rows[0]) throw apiError(404, `Товар со штрихкодом ${code} не найден в каталоге`);
    const product = p.rows[0];

    const l = await c.query(
      `SELECT id, ${t.expCol}::float8 AS expected, ${t.qtyCol}::float8 AS actual
       FROM ${t.lines} WHERE ${t.docFK} = $1 AND product_id = $2 FOR UPDATE`,
      [docId, product.id],
    );
    if (!l.rows[0]) throw apiError(409, `«${product.name}» нет в этом документе`);
    const { id: lineId, expected, actual } = l.rows[0];

    if (t.sign < 0) {
      // shipping: cannot pick more than ordered, nor below stock
      if (actual + qty > expected) {
        throw apiError(409, `«${product.name}»: набрано ${fmtQty(actual)} из ${fmtQty(expected)} — больше нельзя`);
      }
      const s = await c.query(
        'SELECT qty::float8 AS qty FROM stock WHERE warehouse_id=$1 AND product_id=$2 FOR UPDATE',
        [whId, product.id],
      );
      if (!s.rows[0] || s.rows[0].qty < qty) {
        throw apiError(409, `«${product.name}»: недостаточно остатка на складе`);
      }
    }

    await c.query(`UPDATE ${t.lines} SET ${t.qtyCol} = ${t.qtyCol} + $1 WHERE id = $2`, [qty, lineId]);
    if (status === 'pending') {
      await c.query(`UPDATE ${t.docs} SET status = $1 WHERE id = $2`,
        [t.sign < 0 ? 'picking' : 'in_progress', docId]);
    }
    await c.query(
      `INSERT INTO stock_movements (warehouse_id, product_id, qty, kind, ref, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [whId, product.id, t.sign * qty, t.kind, number, userId],
    );
    await c.query(
      `INSERT INTO stock (warehouse_id, product_id, qty) VALUES ($1, $2, $3)
       ON CONFLICT (warehouse_id, product_id) DO UPDATE SET qty = stock.qty + EXCLUDED.qty`,
      [whId, product.id, t.sign * qty],
    );
    return lineId as number;
  });

  return { doc: await getDoc(t, docId), line_id: lineId };
}

// Finishes a document and closes matching open tasks.
async function docComplete(t: DocTables, docId: number, userId: number, username: string) {
  await inTx(async (c) => {
    const d = await c.query(
      `SELECT warehouse_id, status, number FROM ${t.docs} WHERE id = $1 FOR UPDATE`, [docId]);
    if (!d.rows[0]) throw apiError(404, 'Документ не найден');
    const { warehouse_id: whId, status, number } = d.rows[0];
    if (status === 'done') throw apiError(409, 'Документ уже завершён');

    await c.query(`UPDATE ${t.docs} SET status='done', completed_at=now() WHERE id=$1`, [docId]);
    await completeTasksByTitle(c, whId, number);

    const s = await c.query(
      `SELECT COALESCE(sum(${t.qtyCol}),0)::float8 AS total FROM ${t.lines} WHERE ${t.docFK}=$1`, [docId]);
    const title = t.sign < 0 ? 'Отгрузка' : 'Приёмка';
    const verb = t.sign < 0 ? 'отгружено' : 'принято';
    await c.query(
      `INSERT INTO events (user_id, username, warehouse_id, kind, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, username, whId, t.kind, `${title} ${number}: ${verb} ${fmtQty(s.rows[0].total)} ед.`],
    );
  });
  return getDoc(t, docId);
}

export const listReceivingDocs = (whId: number) => listDocs(RECEIVING, whId);
export const getReceivingDoc = (id: number) => getDoc(RECEIVING, id);
export const receivingScan = (id: number, code: string, qty: number, userId: number) =>
  docScan(RECEIVING, id, code, qty, userId);
export const receivingComplete = (id: number, userId: number, username: string) =>
  docComplete(RECEIVING, id, userId, username);

export const listShippingOrders = (whId: number) => listDocs(SHIPPING, whId);
export const getShippingOrder = (id: number) => getDoc(SHIPPING, id);
export const shippingScan = (id: number, code: string, qty: number, userId: number) =>
  docScan(SHIPPING, id, code, qty, userId);
export const shippingComplete = (id: number, userId: number, username: string) =>
  docComplete(SHIPPING, id, userId, username);

// --- Inventory ---------------------------------------------------------------------------------

const SESSION_SELECT = `
  SELECT se.id, se.warehouse_id, se.name, se.status, se.created_at, se.completed_at,
         count(il.id)::int AS total_lines,
         count(il.id) FILTER (WHERE il.counted_qty IS NOT NULL)::int AS counted_lines,
         count(il.id) FILTER (WHERE il.counted_qty IS NOT NULL AND il.counted_qty <> il.expected_qty)::int AS diff_lines
  FROM inventory_sessions se
  LEFT JOIN inventory_lines il ON il.session_id = se.id`;

export async function listInventories(whId: number) {
  return (
    await q(
      `${SESSION_SELECT} WHERE se.warehouse_id = $1 GROUP BY se.id
       ORDER BY (se.status = 'done'), se.created_at DESC LIMIT 50`,
      [whId],
    )
  ).rows;
}

export async function getInventory(id: number) {
  const { rows } = await q(`${SESSION_SELECT} WHERE se.id = $1 GROUP BY se.id`, [id]);
  if (!rows[0]) throw apiError(404, 'Инвентаризация не найдена');
  return rows[0];
}

export async function createInventory(whId: number, name: string) {
  const id = await inTx(async (c) => {
    const r = await c.query(
      'INSERT INTO inventory_sessions (warehouse_id, name) VALUES ($1, $2) RETURNING id',
      [whId, name],
    );
    await c.query(
      `INSERT INTO inventory_lines (session_id, product_id, expected_qty)
       SELECT $1, product_id, qty FROM stock WHERE warehouse_id = $2 AND qty > 0`,
      [r.rows[0].id, whId],
    );
    return r.rows[0].id as number;
  });
  return getInventory(id);
}

export async function inventoryLines(
  id: number, mode: string, query: string, limit: number, offset: number,
) {
  let cond = 'TRUE';
  if (mode === 'counted') cond = 'il.counted_qty IS NOT NULL';
  else if (mode === 'uncounted') cond = 'il.counted_qty IS NULL';
  else if (mode === 'diff') cond = 'il.counted_qty IS NOT NULL AND il.counted_qty <> il.expected_qty';

  const { rows } = await q(
    `SELECT il.id, p.id AS product_id, p.sku, p.barcode, p.name, p.unit,
            il.expected_qty::float8 AS expected_qty, il.counted_qty::float8 AS counted_qty,
            count(*) OVER()::int AS total
     FROM inventory_lines il JOIN products p ON p.id = il.product_id
     WHERE il.session_id = $1 AND ${cond}
       AND ($2 = '' OR p.name ILIKE '%' || $2 || '%' OR p.sku ILIKE '%' || $2 || '%' OR p.barcode = $2)
     ORDER BY (il.counted_qty IS NULL), abs(COALESCE(il.counted_qty,0) - il.expected_qty) DESC, p.name
     LIMIT $3 OFFSET $4`,
    [id, query, limit, offset],
  );
  const total = rows[0]?.total ?? 0;
  return { lines: rows.map(({ total: _t, ...l }: any) => l), total };
}

export async function inventoryScan(id: number, code: string, qty: number, _userId: number) {
  if (!(qty > 0)) throw apiError(400, 'Количество должно быть больше нуля');
  return inTx(async (c) => {
    const s = await c.query(
      'SELECT warehouse_id, status FROM inventory_sessions WHERE id = $1 FOR UPDATE', [id]);
    if (!s.rows[0]) throw apiError(404, 'Инвентаризация не найдена');
    if (s.rows[0].status !== 'active') throw apiError(409, 'Инвентаризация уже завершена');

    const p = await c.query(
      `SELECT ${PRODUCT_COLS} FROM products WHERE barcode = $1 OR sku = $1 LIMIT 1`, [code]);
    if (!p.rows[0]) throw apiError(404, `Товар со штрихкодом ${code} не найден в каталоге`);
    const product = p.rows[0];

    const l = await c.query(
      `INSERT INTO inventory_lines (session_id, product_id, expected_qty, counted_qty)
       VALUES ($1, $2, COALESCE((SELECT qty FROM stock WHERE warehouse_id=$3 AND product_id=$2), 0), $4)
       ON CONFLICT (session_id, product_id)
       DO UPDATE SET counted_qty = COALESCE(inventory_lines.counted_qty, 0) + EXCLUDED.counted_qty
       RETURNING id, expected_qty::float8 AS expected_qty, counted_qty::float8 AS counted_qty`,
      [id, product.id, s.rows[0].warehouse_id, qty],
    );
    return {
      ...l.rows[0],
      product_id: product.id, sku: product.sku, barcode: product.barcode,
      name: product.name, unit: product.unit,
    };
  });
}

// Applies corrections (counted vs. current stock): ledger movement per
// corrected line + stock set to counted, in one transaction.
export async function inventoryComplete(id: number, userId: number, username: string) {
  await inTx(async (c) => {
    const s = await c.query(
      'SELECT warehouse_id, status, name FROM inventory_sessions WHERE id = $1 FOR UPDATE', [id]);
    if (!s.rows[0]) throw apiError(404, 'Инвентаризация не найдена');
    const { warehouse_id: whId, status, name } = s.rows[0];
    if (status !== 'active') throw apiError(409, 'Инвентаризация уже завершена');

    const corr = await c.query(
      `WITH cl AS (
         SELECT il.product_id, il.counted_qty::float8 AS counted, COALESCE(st.qty, 0)::float8 AS cur
         FROM inventory_lines il
         LEFT JOIN stock st ON st.warehouse_id = $2 AND st.product_id = il.product_id
         WHERE il.session_id = $1 AND il.counted_qty IS NOT NULL
           AND il.counted_qty <> COALESCE(st.qty, 0)
       ),
       mv AS (
         INSERT INTO stock_movements (warehouse_id, product_id, qty, kind, ref, user_id)
         SELECT $2, product_id, counted - cur, 'inventory', $3, $4 FROM cl
       )
       INSERT INTO stock (warehouse_id, product_id, qty)
       SELECT $2, product_id, counted FROM cl
       ON CONFLICT (warehouse_id, product_id) DO UPDATE SET qty = EXCLUDED.qty`,
      [id, whId, `ИНВ-${id}`, userId],
    );
    await c.query(
      "UPDATE inventory_sessions SET status='done', completed_at=now() WHERE id=$1", [id]);
    await completeTasksByTitle(c, whId, name);
    await c.query(
      `INSERT INTO events (user_id, username, warehouse_id, kind, message)
       VALUES ($1, $2, $3, 'inventory', $4)`,
      [userId, username, whId,
       `Инвентаризация «${name}» завершена: скорректировано позиций — ${corr.rowCount}`],
    );
  });
  return getInventory(id);
}

// --- Generic table query (reports) -----------------------------------------------------------

export async function queryTable(sql: string, params: unknown[]) {
  const { rows } = await q(sql, params);
  return rows.map((r: any) => Object.values(r));
}
