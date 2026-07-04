export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:shipping');
  return getShippingOrder(requireIdParam(event));
});
