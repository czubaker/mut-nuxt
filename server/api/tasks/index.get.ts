export default defineEventHandler(async (event) => {
  await requireUser(event);
  const whId = requireWarehouseId(event);
  return listTasks(whId, String(getQuery(event).status ?? ''));
});
