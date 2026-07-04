export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:journal');
  const qq = getQuery(event);
  return listEvents(clampLimit(qq.limit, 50, 200), Math.max(0, Number(qq.offset) || 0));
});
