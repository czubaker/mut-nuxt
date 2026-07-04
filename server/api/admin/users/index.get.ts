export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:users');
  return (await listUsers()).map(userOut);
});
