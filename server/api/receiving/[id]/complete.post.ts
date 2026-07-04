export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:receiving');
  return receivingComplete(requireIdParam(event), ctx.user.id, ctx.user.username);
});
