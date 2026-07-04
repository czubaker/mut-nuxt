export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:roles');
  return listPermissions();
});
