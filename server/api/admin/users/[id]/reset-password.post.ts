export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:users');
  const id = Number(getRouterParam(event, 'id'));
  if (!(await getUserById(id))) throw apiError(404, 'Пользователь не найден');
  const body = await readBody(event);
  const password = String(body?.password ?? '');
  if (password.length < 6) throw apiError(400, 'Пароль минимум 6 символов');
  await updateUserFields(id, { passwordHash: hashPassword(password) });
  setResponseStatus(event, 204);
  return null;
});
