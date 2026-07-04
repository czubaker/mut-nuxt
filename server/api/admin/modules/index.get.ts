import { MODULES } from '../../../utils/modules';

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'admin:modules');
  const enabled = await enabledModules();
  return MODULES.map((m) => ({ ...m, enabled: !(m.key in enabled) || enabled[m.key] }));
});
