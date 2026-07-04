import { config } from './config';
import { permissionCatalog } from './modules';
import {
  allPermissionKeys, countUsers, ensurePermission, getRoleByKey, getUserByUsername,
  insertRole, insertUser, replaceRolePermissions, replaceUserRoles,
} from './queries';
import { hashPassword } from './security';
import { seedDemoData } from './wms';

// Idempotent: permission catalog, system admin role (kept in sync), business
// roles (кладовщик / аналитик), the first admin (only if no users), and the
// demo dataset + demo users (only while the product catalog is empty).
export async function seed(): Promise<void> {
  for (const [key, description] of permissionCatalog()) {
    await ensurePermission(key, description);
  }

  const allKeys = await allPermissionKeys();
  const admin = await getRoleByKey('admin');
  if (!admin) {
    const id = await insertRole('admin', 'Администратор', 'Полный доступ ко всем модулям и админке', true);
    await replaceRolePermissions(id, allKeys);
  } else {
    await replaceRolePermissions(admin.id, allKeys);
  }

  const businessRoles = [
    {
      key: 'storekeeper', name: 'Кладовщик',
      description: 'Приёмка, отгрузка, инвентаризация, остатки и сканер',
      permissions: ['module:scanner', 'module:receiving', 'module:shipping', 'module:inventory', 'module:stock'],
    },
    {
      key: 'analyst', name: 'Аналитик',
      description: 'Остатки и отчёты',
      permissions: ['module:stock', 'module:reports'],
    },
  ];
  for (const role of businessRoles) {
    if (!(await getRoleByKey(role.key))) {
      const id = await insertRole(role.key, role.name, role.description, false);
      await replaceRolePermissions(id, role.permissions);
    }
  }

  if ((await countUsers()) === 0) {
    const adminRole = await getRoleByKey('admin');
    const uid = await insertUser(config.adminUsername, hashPassword(config.adminPassword), config.adminFullName);
    await replaceUserRoles(uid, adminRole ? [adminRole.id] : []);
    // eslint-disable-next-line no-console
    console.log(`[seed] created admin user "${config.adminUsername}"`);
  }

  if (config.seedDemo && (await seedDemoData())) {
    // eslint-disable-next-line no-console
    console.log('[seed] demo dataset loaded');
    const demoUsers = [
      { username: 'kladovshik', fullName: 'Алексей Ковалёв', roleKey: 'storekeeper' },
      { username: 'analitik', fullName: 'Анна Соколова', roleKey: 'analyst' },
    ];
    for (const du of demoUsers) {
      if (await getUserByUsername(du.username)) continue;
      const role = await getRoleByKey(du.roleKey);
      const uid = await insertUser(du.username, hashPassword('mut12345'), du.fullName);
      await replaceUserRoles(uid, role ? [role.id] : []);
      // eslint-disable-next-line no-console
      console.log(`[seed] created demo user "${du.username}" (${du.roleKey})`);
    }
  }
}
