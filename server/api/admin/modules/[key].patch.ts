import { MODULES } from '../../../utils/modules';

export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'admin:modules');
  const key = getRouterParam(event, 'key');
  const mod = MODULES.find((m) => m.key === key);
  if (!mod) throw apiError(404, 'Неизвестный модуль');
  const body = await readBody(event).catch(() => null);
  const enabled = Boolean(body?.enabled);
  await setModuleEnabled(mod.key, enabled);
  await addEvent(ctx.user.id, ctx.user.username, null, 'admin',
    `Модуль «${mod.name}» ${enabled ? 'включён' : 'выключен'}`);
  return { key: mod.key, enabled };
});
