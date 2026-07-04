import { REPORT_DEFS } from '../../utils/reports';

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:reports');
  const key = getRouterParam(event, 'key');
  const def = REPORT_DEFS.find((r) => r.key === key);
  if (!def) throw apiError(404, 'Неизвестный отчёт');
  const whId = requireWarehouseId(event);

  // Default period: the last 7 days (inclusive of today).
  const qq = getQuery(event);
  const parseDay = (v: unknown): Date | null => {
    const s = String(v ?? '');
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00`) : null;
  };
  const now = new Date();
  let from = parseDay(qq.from);
  if (!from) {
    from = new Date(now);
    from.setDate(from.getDate() - 6);
    from.setHours(0, 0, 0, 0);
  }
  let to = parseDay(qq.to);
  if (to) to.setDate(to.getDate() + 1); // make "to" inclusive
  else to = new Date(now.getTime() + 24 * 3600 * 1000);

  const rows = await queryTable(def.sql, def.args(whId, from, to));
  return { key: def.key, name: def.name, period: def.period, columns: def.columns, rows };
});
