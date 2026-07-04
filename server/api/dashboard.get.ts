import { MODULES } from '../utils/modules';
import { REPORT_DEFS } from '../utils/reports';

function moduleBadge(key: string, b: any): string {
  switch (key) {
    case 'receiving': {
      const n = b.pending_receivings;
      return n ? `${n} ${plural(n, 'ожидает', 'ожидают', 'ожидают')}` : 'нет ожидающих';
    }
    case 'shipping': {
      const n = b.open_orders;
      return n ? `${n} ${plural(n, 'заказ', 'заказа', 'заказов')}` : 'нет заказов';
    }
    case 'inventory': {
      const n = b.active_inventories;
      return n ? `${n} ${plural(n, 'активна', 'активны', 'активных')}` : 'нет активных';
    }
    case 'stock':
      return `${formatThousands(b.product_count)} SKU`;
    case 'scanner':
      return 'ШК / QR';
    case 'reports':
      return `${REPORT_DEFS.length} форм`;
  }
  return '';
}

export default defineEventHandler(async (event) => {
  const ctx = await requireUser(event);
  const whId = requireWarehouseId(event);

  const wh = await getWarehouse(whId);
  if (!wh) throw apiError(404, 'Склад не найден');

  const [kpis, badges, enabled] = await Promise.all([
    dashboardKPIs(whId), moduleBadgeCounts(whId), enabledModules(),
  ]);

  const mods = MODULES
    .filter((m) => ctx.perms.has(m.permission))
    .filter((m) => !(m.key in enabled) || enabled[m.key])
    .map((m) => ({ ...m, badge: moduleBadge(m.key, badges) }));

  return {
    warehouse: wh,
    shift: currentShift(ctx.user.fullName, ctx.user.username),
    kpis,
    modules: mods,
    notifications: kpis.open_tasks,
  };
});
