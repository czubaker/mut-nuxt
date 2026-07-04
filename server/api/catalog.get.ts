// Каталог для офлайн-кэша клиента (дельта через ?since=). Nitro сам сжимает.
export default defineEventHandler(async (event) => {
  await requireUser(event);
  const sinceRaw = String(getQuery(event).since ?? '');
  let since: string | null = null;
  if (sinceRaw) {
    if (Number.isNaN(Date.parse(sinceRaw))) throw apiError(400, 'Некорректный since (нужен RFC3339)');
    since = sinceRaw;
  }
  const serverTime = new Date().toISOString();
  return { products: await catalog(since), server_time: serverTime };
});
