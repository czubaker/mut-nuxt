export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:shipping');
  return shippingComplete(requireIdParam(event), ctx.user.id, ctx.user.username);
});
