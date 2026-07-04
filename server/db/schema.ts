import {
  pgTable, serial, text, boolean, integer, timestamp, primaryKey,
} from 'drizzle-orm/pg-core';

export const permissions = pgTable('permissions', {
  key: text('key').primaryKey(),
  description: text('description').notNull().default(''),
});

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  isSystem: boolean('is_system').notNull().default(false),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const userRoles = pgTable(
  'user_roles',
  {
    userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    roleId: integer('role_id').notNull().references(() => roles.id, { onDelete: 'cascade' }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.roleId] }) }),
);

export const rolePermissions = pgTable(
  'role_permissions',
  {
    roleId: integer('role_id').notNull().references(() => roles.id, { onDelete: 'cascade' }),
    permissionKey: text('permission_key').notNull().references(() => permissions.key, { onDelete: 'cascade' }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.roleId, t.permissionKey] }) }),
);

export const sessions = pgTable('sessions', {
  token: text('token').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  csrfToken: text('csrf_token').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

// --- Warehouse platform ------------------------------------------------------

import { numeric, uniqueIndex, index } from 'drizzle-orm/pg-core';

export const warehouses = pgTable('warehouses', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  barcode: text('barcode').notNull().unique(),
  name: text('name').notNull(),
  unit: text('unit').notNull().default('шт'),
  price: numeric('price', { precision: 12, scale: 2 }).notNull().default('0'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const stock = pgTable(
  'stock',
  {
    warehouseId: integer('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade' }),
    productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    qty: numeric('qty', { precision: 12, scale: 3 }).notNull().default('0'),
  },
  (t) => ({ pk: primaryKey({ columns: [t.warehouseId, t.productId] }) }),
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: serial('id').primaryKey(),
    ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
    warehouseId: integer('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade' }),
    productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    qty: numeric('qty', { precision: 12, scale: 3 }).notNull(),
    kind: text('kind').notNull(), // receiving | shipping | inventory
    ref: text('ref').notNull().default(''),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => ({ tsIdx: index('idx_movements_ts').on(t.ts), whIdx: index('idx_movements_wh').on(t.warehouseId, t.ts) }),
);

export const receivingDocs = pgTable('receiving_docs', {
  id: serial('id').primaryKey(),
  number: text('number').notNull().unique(),
  warehouseId: integer('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade' }),
  supplier: text('supplier').notNull().default(''),
  status: text('status').notNull().default('pending'), // pending | in_progress | done
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const receivingLines = pgTable(
  'receiving_lines',
  {
    id: serial('id').primaryKey(),
    docId: integer('doc_id').notNull().references(() => receivingDocs.id, { onDelete: 'cascade' }),
    productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    expectedQty: numeric('expected_qty', { precision: 12, scale: 3 }).notNull().default('0'),
    receivedQty: numeric('received_qty', { precision: 12, scale: 3 }).notNull().default('0'),
  },
  (t) => ({ uniq: uniqueIndex('receiving_lines_doc_product').on(t.docId, t.productId) }),
);

export const shippingOrders = pgTable('shipping_orders', {
  id: serial('id').primaryKey(),
  number: text('number').notNull().unique(),
  warehouseId: integer('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade' }),
  customer: text('customer').notNull().default(''),
  status: text('status').notNull().default('pending'), // pending | picking | done
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const shippingLines = pgTable(
  'shipping_lines',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id').notNull().references(() => shippingOrders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    orderedQty: numeric('ordered_qty', { precision: 12, scale: 3 }).notNull().default('0'),
    pickedQty: numeric('picked_qty', { precision: 12, scale: 3 }).notNull().default('0'),
  },
  (t) => ({ uniq: uniqueIndex('shipping_lines_order_product').on(t.orderId, t.productId) }),
);

export const inventorySessions = pgTable('inventory_sessions', {
  id: serial('id').primaryKey(),
  warehouseId: integer('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade' }),
  name: text('name').notNull().default(''),
  status: text('status').notNull().default('active'), // active | done
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const inventoryLines = pgTable(
  'inventory_lines',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id').notNull().references(() => inventorySessions.id, { onDelete: 'cascade' }),
    productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    expectedQty: numeric('expected_qty', { precision: 12, scale: 3 }).notNull().default('0'),
    countedQty: numeric('counted_qty', { precision: 12, scale: 3 }), // NULL = not counted yet
  },
  (t) => ({
    uniq: uniqueIndex('inventory_lines_session_product').on(t.sessionId, t.productId),
    sessIdx: index('idx_inventory_lines_session').on(t.sessionId),
  }),
);

export const tasks = pgTable(
  'tasks',
  {
    id: serial('id').primaryKey(),
    warehouseId: integer('warehouse_id').notNull().references(() => warehouses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    kind: text('kind').notNull().default('other'),
    refId: integer('ref_id'),
    status: text('status').notNull().default('open'), // open | done
    assigneeId: integer('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    doneAt: timestamp('done_at', { withTimezone: true }),
  },
  (t) => ({ whIdx: index('idx_tasks_wh').on(t.warehouseId, t.status) }),
);

export const events = pgTable(
  'events',
  {
    id: serial('id').primaryKey(),
    ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    username: text('username').notNull().default(''),
    warehouseId: integer('warehouse_id').references(() => warehouses.id, { onDelete: 'set null' }),
    kind: text('kind').notNull().default('info'),
    message: text('message').notNull(),
  },
  (t) => ({ tsIdx: index('idx_events_ts').on(t.ts) }),
);

export const modules = pgTable('modules', {
  key: text('key').primaryKey(),
  enabled: boolean('enabled').notNull().default(true),
});
