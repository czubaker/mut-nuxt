export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:receiving');
  return listReceivingDocs(requireWarehouseId(event));
});
