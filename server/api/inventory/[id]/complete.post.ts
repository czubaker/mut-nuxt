export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:inventory');
  return inventoryComplete(requireIdParam(event), ctx.user.id, ctx.user.username);
});
