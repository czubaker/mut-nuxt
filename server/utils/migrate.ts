import { usePool } from './db';

// Idempotent schema, applied on boot (mirrors the Drizzle schema). For
// controlled production changes use drizzle-kit (see drizzle.config.ts).
const DDL = `
CREATE TABLE IF NOT EXISTS permissions (
  key TEXT PRIMARY KEY,
  description TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_key)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
`;

// Warehouse platform DDL (идентична A / mut-svelte).
const WMS_DDL = `
-- Warehouse platform (dashboard, modules) — additive, idempotent.
-- ============================================================================

CREATE TABLE IF NOT EXISTS warehouses (
    id        SERIAL PRIMARY KEY,
    code      TEXT UNIQUE NOT NULL,
    name      TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS products (
    id         SERIAL PRIMARY KEY,
    sku        TEXT UNIQUE NOT NULL,
    barcode    TEXT UNIQUE NOT NULL,
    name       TEXT NOT NULL,
    unit       TEXT NOT NULL DEFAULT 'шт',
    price      NUMERIC(12,2) NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_updated ON products(updated_at);

CREATE TABLE IF NOT EXISTS stock (
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    qty          NUMERIC(12,3) NOT NULL DEFAULT 0,
    PRIMARY KEY (warehouse_id, product_id)
);

-- Ledger: every quantity change goes through here; KPIs and reports read it.
CREATE TABLE IF NOT EXISTS stock_movements (
    id           SERIAL PRIMARY KEY,
    ts           TIMESTAMPTZ NOT NULL DEFAULT now(),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    qty          NUMERIC(12,3) NOT NULL,
    kind         TEXT NOT NULL, -- receiving | shipping | inventory
    ref          TEXT NOT NULL DEFAULT '',
    user_id      INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_movements_ts ON stock_movements(ts);
CREATE INDEX IF NOT EXISTS idx_movements_wh ON stock_movements(warehouse_id, ts);

CREATE TABLE IF NOT EXISTS receiving_docs (
    id           SERIAL PRIMARY KEY,
    number       TEXT UNIQUE NOT NULL,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    supplier     TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL DEFAULT 'pending', -- pending | in_progress | done
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS receiving_lines (
    id           SERIAL PRIMARY KEY,
    doc_id       INTEGER NOT NULL REFERENCES receiving_docs(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    expected_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
    received_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
    UNIQUE (doc_id, product_id)
);

CREATE TABLE IF NOT EXISTS shipping_orders (
    id           SERIAL PRIMARY KEY,
    number       TEXT UNIQUE NOT NULL,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    customer     TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL DEFAULT 'pending', -- pending | picking | done
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS shipping_lines (
    id          SERIAL PRIMARY KEY,
    order_id    INTEGER NOT NULL REFERENCES shipping_orders(id) ON DELETE CASCADE,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    ordered_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
    picked_qty  NUMERIC(12,3) NOT NULL DEFAULT 0,
    UNIQUE (order_id, product_id)
);

CREATE TABLE IF NOT EXISTS inventory_sessions (
    id           SERIAL PRIMARY KEY,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    name         TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL DEFAULT 'active', -- active | done
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS inventory_lines (
    id           SERIAL PRIMARY KEY,
    session_id   INTEGER NOT NULL REFERENCES inventory_sessions(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    expected_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
    counted_qty  NUMERIC(12,3), -- NULL = not counted yet
    UNIQUE (session_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_inventory_lines_session ON inventory_lines(session_id);

CREATE TABLE IF NOT EXISTS tasks (
    id           SERIAL PRIMARY KEY,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    kind         TEXT NOT NULL DEFAULT 'other', -- receiving | shipping | inventory | other
    ref_id       INTEGER,
    status       TEXT NOT NULL DEFAULT 'open',  -- open | done
    assignee_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    done_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_tasks_wh ON tasks(warehouse_id, status);

-- Event journal (админка → журнал событий).
CREATE TABLE IF NOT EXISTS events (
    id           SERIAL PRIMARY KEY,
    ts           TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    username     TEXT NOT NULL DEFAULT '',
    warehouse_id INTEGER REFERENCES warehouses(id) ON DELETE SET NULL,
    kind         TEXT NOT NULL DEFAULT 'info',
    message      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts DESC);

-- Module on/off switches (registry itself lives in code).
CREATE TABLE IF NOT EXISTS modules (
    key     TEXT PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT TRUE
);
`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runMigrations(): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      await usePool().query('SELECT 1');
      break;
    } catch {
      await sleep(1000);
    }
  }
  await usePool().query(DDL);
  await usePool().query(WMS_DDL);
}
