export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:receiving');
  const { barcode, qty } = await readScanBody(event);
  return receivingScan(requireIdParam(event), barcode, qty, ctx.user.id);
});
