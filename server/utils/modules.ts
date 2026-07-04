// Module registry and permission catalog — the single source of truth the
// backend uses to seed permissions, build the dashboard and gate routes.
// Вкл/выкл модулей живёт в БД (таблица modules, управляется из админки).

export interface AppModule {
  key: string;
  name: string;
  icon: string;
  route: string;
  permission: string;
}

export const MODULES: AppModule[] = [
  { key: 'receiving', name: 'Приёмка', icon: 'package-plus', route: '/modules/receiving', permission: 'module:receiving' },
  { key: 'shipping', name: 'Отгрузка', icon: 'truck', route: '/modules/shipping', permission: 'module:shipping' },
  { key: 'inventory', name: 'Инвентаризация', icon: 'clipboard-check', route: '/modules/inventory', permission: 'module:inventory' },
  { key: 'stock', name: 'Остатки', icon: 'search', route: '/modules/stock', permission: 'module:stock' },
  { key: 'scanner', name: 'Сканер', icon: 'scan-barcode', route: '/modules/scanner', permission: 'module:scanner' },
  { key: 'reports', name: 'Отчёты', icon: 'bar-chart-3', route: '/modules/reports', permission: 'module:reports' },
];

export const ADMIN_PERMISSIONS: Array<[string, string]> = [
  ['admin:users', 'Управление пользователями'],
  ['admin:roles', 'Управление ролями'],
  ['admin:modules', 'Управление модулями'],
  ['admin:journal', 'Журнал событий'],
];

export function permissionCatalog(): Array<[string, string]> {
  return [
    ...MODULES.map((m) => [m.permission, `Доступ к модулю: ${m.name}`] as [string, string]),
    ...ADMIN_PERMISSIONS,
  ];
}

export function modulesFor(perms: Set<string>): AppModule[] {
  return MODULES.filter((m) => perms.has(m.permission));
}
