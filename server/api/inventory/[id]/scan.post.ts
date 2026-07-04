export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:inventory');
  const { barcode, qty } = await readScanBody(event);
  return inventoryScan(requireIdParam(event), barcode, qty, ctx.user.id);
});
