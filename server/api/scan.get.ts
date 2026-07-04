export default defineEventHandler(async (event) => {
  const ctx = await requireUser(event);
  if (!ctx.perms.has('module:scanner') && !ctx.perms.has('module:stock')) {
    throw apiError(403, 'Недостаточно прав');
  }
  const code = String(getQuery(event).barcode ?? '').trim();
  if (!code) throw apiError(400, 'Не указан штрихкод');
  const product = await productByCode(code);
  if (!product) throw apiError(404, `Товар со штрихкодом ${code} не найден в каталоге`);
  return { product, stock: await productStock(product.id), source: 'local' };
});
