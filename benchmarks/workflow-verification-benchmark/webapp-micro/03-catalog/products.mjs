import { assertMoneyCents } from '../contracts/contracts.mjs';

const DEFAULT_PRODUCTS = [
  { id: 'sku-mug', name: 'Ceramic Mug', category: 'kitchen', priceCents: 1999 },
  { id: 'sku-lamp', name: 'Desk Lamp', category: 'lighting', priceCents: 3500 },
  { id: 'sku-keyboard', name: 'Mechanical Keyboard', category: 'tech', priceCents: 6000 },
  { id: 'sku-notebook', name: 'Grid Notebook', category: 'stationery', priceCents: 1250 }
];

export function listProducts(seed = DEFAULT_PRODUCTS) {
  return seed.map((item) => {
    assertMoneyCents(item.priceCents, `product.${item.id}.priceCents`);
    return { ...item };
  });
}

export function getProductById(productId, catalog = listProducts()) {
  const found = catalog.find((item) => item.id === productId);
  if (!found) {
    throw new Error(`CATALOG_NOT_FOUND: ${productId}`);
  }
  return found;
}
