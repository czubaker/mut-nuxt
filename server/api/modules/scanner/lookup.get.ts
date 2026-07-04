function onecAuthHeader(): string {
  if (config.onecAuth) return config.onecAuth;
  if (config.onecUser && config.onecPassword) {
    return 'Basic ' + Buffer.from(`${config.onecUser}:${config.onecPassword}`).toString('base64');
  }
  return '';
}

// Proxy a barcode lookup to 1C, adding Basic auth behind our own authorization.
export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:scanner');

  const barcode = String(getQuery(event).barcode ?? '');
  if (!barcode) throw apiError(400, 'Не указан штрихкод');

  const url = new URL(config.onecBaseUrl);
  url.searchParams.set('barcode', barcode);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = onecAuthHeader();
  if (auth) headers.Authorization = auth;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  let resp: Response;
  try {
    resp = await fetch(url, { headers, signal: controller.signal });
  } catch (e: any) {
    throw apiError(502, `Ошибка обращения к 1С: ${e?.message ?? e}`);
  } finally {
    clearTimeout(timeout);
  }

  const text = await resp.text();
  if (resp.status >= 400) throw apiError(resp.status, `1С вернула ошибку: ${text.slice(0, 200)}`);
  try {
    return JSON.parse(text);
  } catch {
    throw apiError(502, '1С вернула некорректный JSON');
  }
});
