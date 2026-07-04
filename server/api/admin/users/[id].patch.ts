export default defineEventHandler(async (event) => {
  const { user: current } = await requirePermission(event, 'admin:users');
  const id = Number(getRouterParam(event, 'id'));
  const target = await getUserById(id);
  if (!target) throw apiError(404, 'Пользователь не найден');

  const body = await readBody(event);
  const patch: Record<string, unknown> = {};
  if (typeof body?.full_name === 'string') patch.fullName = body.full_name;

  if (typeof body?.is_active === 'boolean') {
    if (!body.is_active && id === current.id) throw apiError(400, 'Нельзя отключить самого себя');
    patch.isActive = body.is_active;
  }

  if (Array.isArray(body?.role_ids)) {
    const roleIds: number[] = body.role_ids;
    await assertRolesExist(roleIds);
    if (id === current.id) {
      const all = await listRoles();
      const keeps = all.filter((r) => roleIds.includes(r.id)).some((r) => r.permissions.includes('admin:roles'));
      if (!keeps) throw apiError(400, 'Нельзя снять с себя административные права');
    }
    await replaceUserRoles(id, roleIds);
  }

  await updateUserFields(id, patch);
  return userOut((await getUserById(id))!);
});
