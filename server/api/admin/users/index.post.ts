export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:users');
  const body = await readBody(event);
  const username = String(body?.username ?? '');
  const password = String(body?.password ?? '');
  const roleIds: number[] = Array.isArray(body?.role_ids) ? body.role_ids : [];

  if (username.length < 3 || username.length > 64) throw apiError(400, 'Логин: 3–64 символа');
  if (password.length < 6) throw apiError(400, 'Пароль минимум 6 символов');
  await assertRolesExist(roleIds);
  if (await getUserByUsername(username)) throw apiError(409, 'Пользователь с таким логином уже существует');

  const uid = await insertUser(username, hashPassword(password), String(body?.full_name ?? ''));
  await replaceUserRoles(uid, roleIds);
  setResponseStatus(event, 201);
  return userOut((await getUserById(uid))!);
});
