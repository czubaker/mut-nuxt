export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:shipping');
  const { barcode, qty } = await readScanBody(event);
  return shippingScan(requireIdParam(event), barcode, qty, ctx.user.id);
});
