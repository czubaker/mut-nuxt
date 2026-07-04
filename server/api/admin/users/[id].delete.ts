export default defineEventHandler(async (event) => {
  const { user: current } = await requirePermission(event, 'admin:users');
  const id = Number(getRouterParam(event, 'id'));
  if (id === current.id) throw apiError(400, 'Нельзя удалить самого себя');
  if (!(await getUserById(id))) throw apiError(404, 'Пользователь не найден');
  await updateUserFields(id, { isActive: false });
  setResponseStatus(event, 204);
  return null;
});
