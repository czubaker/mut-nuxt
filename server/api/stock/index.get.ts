export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:stock');
  const whId = requireWarehouseId(event);
  const qq = getQuery(event);
  return stockList(
    whId, String(qq.q ?? '').trim(),
    clampLimit(qq.limit, 50, 200), Math.max(0, Number(qq.offset) || 0),
  );
});
