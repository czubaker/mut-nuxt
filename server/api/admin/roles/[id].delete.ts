export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:roles');
  const id = Number(getRouterParam(event, 'id'));
  const role = await getRole(id);
  if (!role) throw apiError(404, 'Роль не найдена');
  if (role.isSystem) throw apiError(400, 'Нельзя удалить системную роль');
  await deleteRole(id);
  setResponseStatus(event, 204);
  return null;
});
