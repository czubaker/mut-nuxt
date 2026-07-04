const ROLE_KEY_RE = /^[a-z0-9_:-]+$/;

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:roles');
  const body = await readBody(event);
  const key = String(body?.key ?? '');
  const name = String(body?.name ?? '');
  const perms: string[] = Array.isArray(body?.permissions) ? body.permissions : [];

  if (key.length < 2 || !ROLE_KEY_RE.test(key)) throw apiError(400, 'Ключ: латиница, цифры, _:- (мин. 2)');
  if (!name) throw apiError(400, 'Укажите название');
  await assertPermsExist(perms);
  if (await getRoleByKey(key)) throw apiError(409, 'Роль с таким ключом уже существует');

  const id = await insertRole(key, name, String(body?.description ?? ''), false);
  await replaceRolePermissions(id, perms);
  setResponseStatus(event, 201);
  return roleOut((await getRole(id))!);
});
