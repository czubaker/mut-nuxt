export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:receiving');
  return getReceivingDoc(requireIdParam(event));
});
