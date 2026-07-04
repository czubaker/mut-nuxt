import { eq, inArray, sql } from 'drizzle-orm';
import { permissions, rolePermissions, roles, sessions, userRoles, users } from '../db/schema';
import { useDb } from './db';

export type UserWithRoles = typeof users.$inferSelect & { roles: string[] };
export type RoleWithPerms = typeof roles.$inferSelect & { permissions: string[] };

// --- Sessions --------------------------------------------------------------
export async function createSession(token: string, userId: number, csrfToken: string, expiresAt: Date) {
  await useDb().insert(sessions).values({ token, userId, csrfToken, expiresAt });
}
export async function getSession(token: string) {
  const rows = await useDb().select().from(sessions).where(eq(sessions.token, token)).limit(1);
  return rows[0] ?? null;
}
export async function deleteSession(token: string) {
  await useDb().delete(sessions).where(eq(sessions.token, token));
}
export async function deleteExpiredSessions() {
  await useDb().delete(sessions).where(sql`${sessions.expiresAt} < now()`);
}

// --- Users -----------------------------------------------------------------
async function roleKeysFor(userId: number): Promise<string[]> {
  const rows = await useDb()
    .select({ key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId));
  return rows.map((r) => r.key);
}

export async function getUserById(id: number): Promise<UserWithRoles | null> {
  const rows = await useDb().select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ? { ...rows[0], roles: await roleKeysFor(id) } : null;
}
export async function getUserByUsername(username: string): Promise<UserWithRoles | null> {
  const rows = await useDb().select().from(users).where(eq(users.username, username)).limit(1);
  return rows[0] ? { ...rows[0], roles: await roleKeysFor(rows[0].id) } : null;
}

export async function listUsers(): Promise<UserWithRoles[]> {
  const db = useDb();
  const all = await db.select().from(users).orderBy(users.id);
  const links = await db
    .select({ userId: userRoles.userId, key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId));
  return all.map((u) => ({ ...u, roles: links.filter((l) => l.userId === u.id).map((l) => l.key) }));
}

export async function countUsers(): Promise<number> {
  const rows = await useDb().select({ id: users.id }).from(users).limit(1);
  return rows.length;
}

export async function permissionKeys(userId: number): Promise<Set<string>> {
  const rows = await useDb()
    .selectDistinct({ key: rolePermissions.permissionKey })
    .from(userRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .where(eq(userRoles.userId, userId));
  return new Set(rows.map((r) => r.key));
}

export async function replaceUserRoles(userId: number, roleIds: number[]) {
  const db = useDb();
  await db.delete(userRoles).where(eq(userRoles.userId, userId));
  if (roleIds.length) await db.insert(userRoles).values(roleIds.map((roleId) => ({ userId, roleId })));
}

export async function insertUser(username: string, passwordHash: string, fullName: string): Promise<number> {
  const [row] = await useDb().insert(users).values({ username, passwordHash, fullName }).returning({ id: users.id });
  return row.id;
}
export async function updateUserFields(id: number, patch: Partial<typeof users.$inferInsert>) {
  if (Object.keys(patch).length) await useDb().update(users).set(patch).where(eq(users.id, id));
}
export async function countValidRoleIds(ids: number[]): Promise<number> {
  if (!ids.length) return 0;
  const rows = await useDb().select({ id: roles.id }).from(roles).where(inArray(roles.id, ids));
  return rows.length;
}

// --- Roles -----------------------------------------------------------------
export async function listRoles(): Promise<RoleWithPerms[]> {
  const db = useDb();
  const all = await db.select().from(roles).orderBy(roles.id);
  const links = await db.select().from(rolePermissions);
  return all.map((r) => ({
    ...r,
    permissions: links.filter((l) => l.roleId === r.id).map((l) => l.permissionKey),
  }));
}
export async function getRole(id: number): Promise<RoleWithPerms | null> {
  return (await listRoles()).find((r) => r.id === id) ?? null;
}
export async function getRoleByKey(key: string): Promise<RoleWithPerms | null> {
  return (await listRoles()).find((r) => r.key === key) ?? null;
}
export async function insertRole(key: string, name: string, description: string, isSystem = false): Promise<number> {
  const [row] = await useDb().insert(roles).values({ key, name, description, isSystem }).returning({ id: roles.id });
  return row.id;
}
export async function updateRoleFields(id: number, patch: Partial<typeof roles.$inferInsert>) {
  if (Object.keys(patch).length) await useDb().update(roles).set(patch).where(eq(roles.id, id));
}
export async function deleteRole(id: number) {
  await useDb().delete(roles).where(eq(roles.id, id));
}
export async function replaceRolePermissions(roleId: number, keys: string[]) {
  const db = useDb();
  await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
  if (keys.length) await db.insert(rolePermissions).values(keys.map((permissionKey) => ({ roleId, permissionKey })));
}

// --- Permissions -----------------------------------------------------------
export async function listPermissions() {
  return useDb().select().from(permissions).orderBy(permissions.key);
}
export async function ensurePermission(key: string, description: string) {
  await useDb()
    .insert(permissions)
    .values({ key, description })
    .onConflictDoUpdate({ target: permissions.key, set: { description } });
}
export async function allPermissionKeys(): Promise<string[]> {
  return (await useDb().select({ key: permissions.key }).from(permissions)).map((p) => p.key);
}
export async function countValidPermissionKeys(keys: string[]): Promise<number> {
  if (!keys.length) return 0;
  const rows = await useDb().select({ key: permissions.key }).from(permissions).where(inArray(permissions.key, keys));
  return rows.length;
}
