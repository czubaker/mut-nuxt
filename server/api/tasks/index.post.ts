export default defineEventHandler(async (event) => {
  await requireUser(event);
  const body = await readBody(event).catch(() => null);
  const whId = Number(body?.warehouse_id);
  const title = String(body?.title ?? '').trim();
  if (!Number.isInteger(whId) || whId <= 0 || !title) {
    throw apiError(400, 'Нужны warehouse_id и title');
  }
  setResponseStatus(event, 201);
  return createTask(whId, title, String(body?.kind || 'other'));
});
