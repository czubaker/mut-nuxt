export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:roles');
  const id = Number(getRouterParam(event, 'id'));
  const role = await getRole(id);
  if (!role) throw apiError(404, 'Роль не найдена');

  const body = await readBody(event);
  const hasPerms = Array.isArray(body?.permissions);
  if (role.isSystem && hasPerms) throw apiError(400, 'Нельзя менять права системной роли');

  const patch: Record<string, unknown> = {};
  if (typeof body?.name === 'string') patch.name = body.name;
  if (typeof body?.description === 'string') patch.description = body.description;
  await updateRoleFields(id, patch);

  if (hasPerms) {
    await assertPermsExist(body.permissions);
    await replaceRolePermissions(id, body.permissions);
  }
  return roleOut((await getRole(id))!);
});
