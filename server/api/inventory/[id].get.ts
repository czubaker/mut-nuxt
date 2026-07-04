export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:inventory');
  return getInventory(requireIdParam(event));
});
