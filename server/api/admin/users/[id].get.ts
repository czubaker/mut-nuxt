export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:users');
  const user = await getUserById(Number(getRouterParam(event, 'id')));
  if (!user) throw apiError(404, 'Пользователь не найден');
  return userOut(user);
});
