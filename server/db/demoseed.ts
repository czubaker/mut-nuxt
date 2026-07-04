// Auto-generated from mut-svelte demoseed.sql — единый демо-набор для A и D.
export const DEMO_SEED_SQL = `
-- Demo dataset. Executed once, only when "products" is empty (see store.SeedDemo).
-- Deterministic: seeded PRNG, arithmetic name/price generation. Matches the
-- reference design: 3 pending receivings, 7 orders, 1 active inventory with
-- 3 discrepancies, 11 open tasks, live "today" KPIs on Склад №1.

SELECT setseed(0.42);

-- Склады -----------------------------------------------------------------
INSERT INTO warehouses (code, name) VALUES
  ('WH1', 'Склад №1'),
  ('WH2', 'Склад №2'),
  ('WH3', 'Склад №3')
ON CONFLICT (code) DO NOTHING;

-- Товары: 12 480 SKU, корректный EAN-13 (внутренний префикс 200) -----------
INSERT INTO products (sku, barcode, name, unit, price)
SELECT
  'SKU-' || lpad(i::text, 6, '0'),
  x.b12 || (((10 - (
      SELECT sum((substr(x.b12, p, 1))::int * CASE WHEN p % 2 = 1 THEN 1 ELSE 3 END)
      FROM generate_series(1, 12) AS p
    ) % 10) % 10))::text,
  (ARRAY['Кабель ВВГнг','Труба ПНД','Саморез оцинк.','Перчатки нитрил','Лента упаковочная',
         'Короб монтажный','Хомут нейлоновый','Изолента ПВХ','Розетка накладная','Выключатель 1-кл',
         'Лампа LED','Профиль алюм.','Уголок стальной','Клей монтажный','Герметик силикон',
         'Плёнка стрейч','Скотч армированный','Мешок ПП','Фильтр воздушный','Подшипник 6204'])[1 + i % 20]
    || ' ' ||
  (ARRAY['3x2.5','16 мм','4.2x75','р.9','50 мм','100x100','200 мм','19 мм','IP44','белый',
         'E27 9Вт','40x20','50x50x4','310 мл','280 мл','500 мм','48 мм','55x105','G4','2RS'])[1 + i % 20]
    || ', ' ||
  (ARRAY['Стандарт','Профи','Эконом','Премиум','ГОСТ'])[1 + (i / 20) % 5] || '-' || (100 + i / 100)::text,
  (ARRAY['м','м','уп','пара','м','шт','уп','шт','шт','шт','шт','м','м','шт','шт','м','шт','уп','шт','шт'])[1 + i % 20],
  (50 + (i * 37) % 20000) + round((random() * 500)::numeric, 2)
FROM generate_series(1, 12480) AS g(i)
CROSS JOIN LATERAL (SELECT '200' || lpad(i::text, 9, '0') AS b12) AS x;

-- Остатки: ~70% позиций на каждом складе ----------------------------------
INSERT INTO stock (warehouse_id, product_id, qty)
SELECT w.id, p.id, floor(random() * 500)
FROM warehouses w CROSS JOIN products p
WHERE (p.id + w.id) % 10 < 7;

-- Приёмка: 3 ожидают на Складе №1, одна завершена вчера, одна на Складе №2 --
INSERT INTO receiving_docs (number, warehouse_id, supplier, status, created_at, completed_at) VALUES
  ('ПР-000101', 1, 'ТОО «СтройКомплект»', 'pending', now() - interval '3 hours', NULL),
  ('ПР-000102', 1, 'ИП Жумабеков',         'pending', now() - interval '2 hours', NULL),
  ('ПР-000103', 1, 'ТОО «ЭлектроТрейд»',   'pending', now() - interval '55 minutes', NULL),
  ('ПР-000099', 1, 'ТОО «СтройКомплект»',  'done',    now() - interval '1 day',  now() - interval '20 hours'),
  ('ПР-000104', 2, 'ТОО «Метиз-Астана»',   'pending', now() - interval '4 hours', NULL);

INSERT INTO receiving_lines (doc_id, product_id, expected_qty, received_qty)
SELECT d.id, p.id, 10 + (p.id * 7) % 40,
       CASE WHEN d.status = 'done' THEN 10 + (p.id * 7) % 40 ELSE 0 END
FROM receiving_docs d
CROSS JOIN LATERAL (
  SELECT id FROM products ORDER BY id OFFSET (d.id * 37) % 900 LIMIT 4
) AS p;

-- Отгрузка: 7 заказов на Складе №1 + один выполненный ----------------------
INSERT INTO shipping_orders (number, warehouse_id, customer, status, created_at, completed_at)
SELECT 'ЗК-00' || (1200 + i)::text, 1,
       (ARRAY['ТОО «Мегастрой»','ИП Сафина','ТОО «Айкор»','АО «КазМонтаж»','ТОО «Форте-Снаб»',
              'ИП Оспанов','ТОО «Дельта-Трейд»'])[i],
       'pending', now() - (i || ' hours')::interval, NULL
FROM generate_series(1, 7) AS g(i);
INSERT INTO shipping_orders (number, warehouse_id, customer, status, created_at, completed_at) VALUES
  ('ЗК-001199', 1, 'ТОО «Мегастрой»', 'done', now() - interval '1 day', now() - interval '22 hours');

INSERT INTO shipping_lines (order_id, product_id, ordered_qty, picked_qty)
SELECT o.id, p.id, 1 + (p.id * 3) % 12,
       CASE WHEN o.status = 'done' THEN 1 + (p.id * 3) % 12 ELSE 0 END
FROM shipping_orders o
CROSS JOIN LATERAL (
  SELECT id FROM products ORDER BY id OFFSET 1000 + (o.id * 53) % 900 LIMIT 3
) AS p;

-- Инвентаризация: 1 активная (зона А), 3 расхождения из 25 посчитанных ------
INSERT INTO inventory_sessions (warehouse_id, name, status, created_at)
VALUES (1, 'Зона А, стеллажи 1–4', 'active', now() - interval '90 minutes');

INSERT INTO inventory_lines (session_id, product_id, expected_qty, counted_qty)
SELECT s.id, t.product_id, t.qty,
       CASE
         WHEN t.rn <= 3  THEN t.qty + (ARRAY[-2, 3, -1])[t.rn]
         WHEN t.rn <= 25 THEN t.qty
         ELSE NULL
       END
FROM inventory_sessions s
CROSS JOIN LATERAL (
  SELECT product_id, qty, row_number() OVER (ORDER BY product_id) AS rn
  FROM stock WHERE warehouse_id = 1 AND qty > 0
  ORDER BY product_id LIMIT 40
) AS t
WHERE s.status = 'active';

-- Задачи: 11 открытых на Складе №1 ------------------------------------------
INSERT INTO tasks (warehouse_id, title, kind, status, created_at)
SELECT 1, t.title, t.kind, 'open', now() - (t.ord || ' hours')::interval
FROM (VALUES
  ('Принять поставку ПР-000101',                'receiving', 1),
  ('Принять поставку ПР-000102',                'receiving', 2),
  ('Принять поставку ПР-000103',                'receiving', 3),
  ('Собрать заказ ЗК-001201',                   'shipping',  4),
  ('Собрать заказ ЗК-001202',                   'shipping',  5),
  ('Собрать заказ ЗК-001203',                   'shipping',  6),
  ('Пересчитать зону А, стеллажи 1–4',          'inventory', 7),
  ('Проверить расхождение по Кабель ВВГнг',     'inventory', 8),
  ('Разместить товар из зоны приёмки',          'other',     9),
  ('Подготовить паллеты для завтрашней отгрузки','other',    10),
  ('Проверить сроки годности в зоне Б',         'other',     11)
) AS t(title, kind, ord);
INSERT INTO tasks (warehouse_id, title, kind, status, created_at, done_at) VALUES
  (1, 'Собрать заказ ЗК-001199',   'shipping', 'done', now() - interval '1 day', now() - interval '22 hours'),
  (2, 'Принять поставку ПР-000104','receiving','open', now() - interval '4 hours', NULL);

-- «Сегодняшние» движения — живые KPI: принято 482, отгружено 357 -----------
-- Приёмка +482 ед. по товарам 1–5; отгрузка −357 ед. по товарам 6–8.
-- Остатки меняем ровно на суммы движений (перед отгрузкой — страховочный запас).
INSERT INTO stock (warehouse_id, product_id, qty)
SELECT 1, p.id, 600 FROM (SELECT id FROM products ORDER BY id OFFSET 5 LIMIT 3) AS p
ON CONFLICT (warehouse_id, product_id) DO UPDATE SET qty = stock.qty + 600;

WITH m(n, qty) AS (VALUES (1, 100.0), (2, 100.0), (3, 100.0), (4, 100.0), (5, 82.0)),
mm AS (
  SELECT m.n, m.qty, p.id AS product_id
  FROM m CROSS JOIN LATERAL (SELECT id FROM products ORDER BY id OFFSET m.n - 1 LIMIT 1) AS p
),
ins AS (
  INSERT INTO stock_movements (ts, warehouse_id, product_id, qty, kind, ref)
  SELECT now() - interval '5 hours' + (n || ' minutes')::interval, 1, product_id, qty, 'receiving', 'ПР-000099'
  FROM mm RETURNING product_id, qty
)
INSERT INTO stock (warehouse_id, product_id, qty)
SELECT 1, product_id, qty FROM ins
ON CONFLICT (warehouse_id, product_id) DO UPDATE SET qty = stock.qty + EXCLUDED.qty;

WITH m(n, qty) AS (VALUES (1, 150.0), (2, 107.0), (3, 100.0)),
mm AS (
  SELECT m.n, m.qty, p.id AS product_id
  FROM m CROSS JOIN LATERAL (SELECT id FROM products ORDER BY id OFFSET 4 + m.n LIMIT 1) AS p
),
ins AS (
  INSERT INTO stock_movements (ts, warehouse_id, product_id, qty, kind, ref)
  SELECT now() - interval '3 hours' + (n || ' minutes')::interval, 1, product_id, -qty, 'shipping', 'ЗК-001199'
  FROM mm RETURNING product_id, qty
)
UPDATE stock SET qty = stock.qty - ins.qty
FROM ins WHERE stock.warehouse_id = 1 AND stock.product_id = ins.product_id;

-- Журнал событий -------------------------------------------------------------
INSERT INTO events (ts, username, warehouse_id, kind, message) VALUES
  (now() - interval '5 hours',   'admin',      1, 'auth',      'Вход в систему'),
  (now() - interval '4 hours',   'kladovshik', 1, 'auth',      'Вход в систему'),
  (now() - interval '3.9 hours', 'kladovshik', 1, 'receiving', 'Приёмка ПР-000099: принято 482 ед.'),
  (now() - interval '3.5 hours', 'kladovshik', 1, 'shipping',  'Отгрузка ЗК-001199: отгружено 357 ед.'),
  (now() - interval '90 minutes','kladovshik', 1, 'inventory', 'Начата инвентаризация «Зона А, стеллажи 1–4»'),
  (now() - interval '70 minutes','kladovshik', 1, 'inventory', 'Расхождение: Кабель ВВГнг 3x2.5 (−2)'),
  (now() - interval '45 minutes','analitik',   1, 'auth',      'Вход в систему'),
  (now() - interval '30 minutes','admin',      2, 'info',      'Создан документ приёмки ПР-000104');

-- Реестр модулей: всё включено ------------------------------------------------
INSERT INTO modules (key, enabled) VALUES
  ('receiving', TRUE), ('shipping', TRUE), ('inventory', TRUE),
  ('stock', TRUE), ('scanner', TRUE), ('reports', TRUE)
ON CONFLICT (key) DO NOTHING;
`;
