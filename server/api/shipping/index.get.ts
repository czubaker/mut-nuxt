export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:shipping');
  return listShippingOrders(requireWarehouseId(event));
});
