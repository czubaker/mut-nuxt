export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:inventory');
  const qq = getQuery(event);
  return inventoryLines(
    requireIdParam(event), String(qq.mode ?? ''), String(qq.q ?? '').trim(),
    clampLimit(qq.limit, 50, 200), Math.max(0, Number(qq.offset) || 0),
  );
});
