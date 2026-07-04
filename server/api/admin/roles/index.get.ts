export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:roles');
  return (await listRoles()).map(roleOut);
});
