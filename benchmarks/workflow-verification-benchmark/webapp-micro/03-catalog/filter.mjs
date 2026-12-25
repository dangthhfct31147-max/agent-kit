export function filterProducts(catalog, { category, maxPriceCents, query } = {}) {
  const normalized = query ? query.trim().toLowerCase() : '';
  return catalog.filter((item) => {
    if (category && item.category !== category) return false;
    if (typeof maxPriceCents === 'number' && item.priceCents > maxPriceCents) return false;
    if (normalized && !item.name.toLowerCase().includes(normalized)) return false;
    return true;
  });
}
