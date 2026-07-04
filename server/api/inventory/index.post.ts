export default defineEventHandler(async (event) => {
  const ctx = await requirePermission(event, 'module:inventory');
  const body = await readBody(event).catch(() => null);
  const whId = Number(body?.warehouse_id);
  if (!Number.isInteger(whId) || whId <= 0) throw apiError(400, 'Не указан склад');
  let name = String(body?.name ?? '').trim();
  if (!name) {
    const now = new Date();
    const p = (x: number) => String(x).padStart(2, '0');
    name = `Инвентаризация от ${p(now.getDate())}.${p(now.getMonth() + 1)}`;
  }
  const sess = await createInventory(whId, name);
  await addEvent(ctx.user.id, ctx.user.username, whId, 'inventory', `Начата инвентаризация «${name}»`);
  setResponseStatus(event, 201);
  return sess;
});
