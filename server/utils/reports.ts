// Report generator: each form is a SQL query returning display-ready values;
// the client renders a generic table. 8 форм — как в макете. SQL идентичен A.

export interface ReportCol { key: string; label: string; align?: 'right' }

export interface ReportDef {
  key: string; name: string; desc: string; icon: string;
  period: boolean; columns: ReportCol[];
  sql: string;
  args: (whId: number, from: Date, to: Date) => unknown[];
}

const whArgs = (whId: number) => [whId];
const whPeriodArgs = (whId: number, from: Date, to: Date) => [whId, from, to];

export const REPORT_DEFS: ReportDef[] = [
  {
    key: 'stock_by_warehouse', name: 'Остатки по складам', icon: 'warehouse', period: false,
    desc: 'Сводка по всем складам: позиции, единицы, стоимость запаса',
    columns: [
      { key: 'wh', label: 'Склад' }, { key: 'sku', label: 'Позиций', align: 'right' },
      { key: 'units', label: 'Единиц', align: 'right' }, { key: 'value', label: 'Стоимость, ₸', align: 'right' },
    ],
    sql: `SELECT w.name::text,
                 count(*) FILTER (WHERE st.qty > 0)::int,
                 COALESCE(sum(st.qty), 0)::float8,
                 round(COALESCE(sum(st.qty * p.price), 0))::float8
          FROM warehouses w
          LEFT JOIN stock st ON st.warehouse_id = w.id
          LEFT JOIN products p ON p.id = st.product_id
          WHERE w.is_active
          GROUP BY w.id, w.name ORDER BY w.id`,
    args: () => [],
  },
  {
    key: 'stock_top', name: 'Топ-50 по стоимости запаса', icon: 'trending-up', period: false,
    desc: 'Самые дорогие позиции на выбранном складе',
    columns: [
      { key: 'sku', label: 'Артикул' }, { key: 'name', label: 'Наименование' },
      { key: 'qty', label: 'Кол-во', align: 'right' }, { key: 'price', label: 'Цена, ₸', align: 'right' },
      { key: 'value', label: 'Сумма, ₸', align: 'right' },
    ],
    sql: `SELECT p.sku::text, p.name::text, st.qty::float8, p.price::float8,
                 round(st.qty * p.price)::float8
          FROM stock st JOIN products p ON p.id = st.product_id
          WHERE st.warehouse_id = $1 AND st.qty > 0
          ORDER BY st.qty * p.price DESC LIMIT 50`,
    args: whArgs,
  },
  {
    key: 'movements', name: 'Движения за период', icon: 'arrow-right-left', period: true,
    desc: 'Журнал движений: приёмка, отгрузка, корректировки',
    columns: [
      { key: 'ts', label: 'Когда' }, { key: 'kind', label: 'Тип' }, { key: 'name', label: 'Товар' },
      { key: 'qty', label: 'Кол-во', align: 'right' }, { key: 'ref', label: 'Документ' }, { key: 'user', label: 'Кто' },
    ],
    sql: `SELECT to_char(m.ts, 'DD.MM HH24:MI')::text,
                 CASE m.kind WHEN 'receiving' THEN 'Приёмка' WHEN 'shipping' THEN 'Отгрузка'
                             ELSE 'Инвентаризация' END::text,
                 p.name::text, m.qty::float8, m.ref::text, COALESCE(u.username, '—')::text
          FROM stock_movements m
          JOIN products p ON p.id = m.product_id
          LEFT JOIN users u ON u.id = m.user_id
          WHERE m.warehouse_id = $1 AND m.ts >= $2 AND m.ts < $3
          ORDER BY m.ts DESC LIMIT 500`,
    args: whPeriodArgs,
  },
  {
    key: 'receiving', name: 'Приёмка за период', icon: 'package-plus', period: true,
    desc: 'Документы приёмки со статусом и прогрессом',
    columns: [
      { key: 'number', label: 'Номер' }, { key: 'supplier', label: 'Поставщик' }, { key: 'status', label: 'Статус' },
      { key: 'created', label: 'Создан' }, { key: 'lines', label: 'Строк', align: 'right' },
      { key: 'expected', label: 'Ожидалось', align: 'right' }, { key: 'received', label: 'Принято', align: 'right' },
    ],
    sql: `SELECT d.number::text, d.supplier::text,
                 CASE d.status WHEN 'pending' THEN 'Ожидает' WHEN 'in_progress' THEN 'В работе'
                               ELSE 'Завершён' END::text,
                 to_char(d.created_at, 'DD.MM HH24:MI')::text,
                 count(l.id)::int, COALESCE(sum(l.expected_qty), 0)::float8,
                 COALESCE(sum(l.received_qty), 0)::float8
          FROM receiving_docs d LEFT JOIN receiving_lines l ON l.doc_id = d.id
          WHERE d.warehouse_id = $1 AND d.created_at >= $2 AND d.created_at < $3
          GROUP BY d.id ORDER BY d.created_at DESC LIMIT 200`,
    args: whPeriodArgs,
  },
  {
    key: 'shipping', name: 'Отгрузка за период', icon: 'truck', period: true,
    desc: 'Заказы на отгрузку со статусом и прогрессом сборки',
    columns: [
      { key: 'number', label: 'Номер' }, { key: 'customer', label: 'Получатель' }, { key: 'status', label: 'Статус' },
      { key: 'created', label: 'Создан' }, { key: 'lines', label: 'Строк', align: 'right' },
      { key: 'ordered', label: 'Заказано', align: 'right' }, { key: 'picked', label: 'Набрано', align: 'right' },
    ],
    sql: `SELECT o.number::text, o.customer::text,
                 CASE o.status WHEN 'pending' THEN 'Ожидает' WHEN 'picking' THEN 'Сборка'
                               ELSE 'Завершён' END::text,
                 to_char(o.created_at, 'DD.MM HH24:MI')::text,
                 count(l.id)::int, COALESCE(sum(l.ordered_qty), 0)::float8,
                 COALESCE(sum(l.picked_qty), 0)::float8
          FROM shipping_orders o LEFT JOIN shipping_lines l ON l.order_id = o.id
          WHERE o.warehouse_id = $1 AND o.created_at >= $2 AND o.created_at < $3
          GROUP BY o.id ORDER BY o.created_at DESC LIMIT 200`,
    args: whPeriodArgs,
  },
  {
    key: 'discrepancies', name: 'Расхождения инвентаризаций', icon: 'triangle-alert', period: false,
    desc: 'Все посчитанные строки с расхождением учёт/факт',
    columns: [
      { key: 'session', label: 'Инвентаризация' }, { key: 'sku', label: 'Артикул' }, { key: 'name', label: 'Товар' },
      { key: 'expected', label: 'Учёт', align: 'right' }, { key: 'counted', label: 'Факт', align: 'right' },
      { key: 'diff', label: 'Разница', align: 'right' },
    ],
    sql: `SELECT se.name::text, p.sku::text, p.name::text,
                 il.expected_qty::float8, il.counted_qty::float8,
                 (il.counted_qty - il.expected_qty)::float8
          FROM inventory_lines il
          JOIN inventory_sessions se ON se.id = il.session_id
          JOIN products p ON p.id = il.product_id
          WHERE se.warehouse_id = $1 AND il.counted_qty IS NOT NULL
            AND il.counted_qty <> il.expected_qty
          ORDER BY abs(il.counted_qty - il.expected_qty) DESC LIMIT 200`,
    args: whArgs,
  },
  {
    key: 'zero_stock', name: 'Нулевые остатки', icon: 'package-x', period: false,
    desc: 'Позиции с нулевым или отрицательным остатком на складе',
    columns: [
      { key: 'sku', label: 'Артикул' }, { key: 'name', label: 'Наименование' },
      { key: 'qty', label: 'Остаток', align: 'right' },
    ],
    sql: `SELECT p.sku::text, p.name::text, st.qty::float8
          FROM stock st JOIN products p ON p.id = st.product_id
          WHERE st.warehouse_id = $1 AND st.qty <= 0
          ORDER BY st.qty, p.name LIMIT 200`,
    args: whArgs,
  },
  {
    key: 'user_activity', name: 'Активность пользователей', icon: 'users', period: true,
    desc: 'События журнала по пользователям за период',
    columns: [
      { key: 'user', label: 'Пользователь' }, { key: 'total', label: 'Всего', align: 'right' },
      { key: 'receiving', label: 'Приёмка', align: 'right' }, { key: 'shipping', label: 'Отгрузка', align: 'right' },
      { key: 'inventory', label: 'Инв-ция', align: 'right' }, { key: 'auth', label: 'Входы', align: 'right' },
    ],
    sql: `SELECT e.username::text, count(*)::int,
                 count(*) FILTER (WHERE e.kind = 'receiving')::int,
                 count(*) FILTER (WHERE e.kind = 'shipping')::int,
                 count(*) FILTER (WHERE e.kind = 'inventory')::int,
                 count(*) FILTER (WHERE e.kind = 'auth')::int
          FROM events e
          WHERE (e.warehouse_id = $1 OR e.warehouse_id IS NULL)
            AND e.ts >= $2 AND e.ts < $3
          GROUP BY e.username ORDER BY count(*) DESC LIMIT 100`,
    args: whPeriodArgs,
  },
];

// Публичное описание (без SQL) для GET /api/reports.
export function reportList() {
  return REPORT_DEFS.map(({ sql: _s, args: _a, ...pub }) => pub);
}
