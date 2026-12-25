import { DOM_IDS, formatCentsToUsd } from '../01-auth-and-tokens/tokens.mjs';
import { assertMoneyCents } from '../contracts/contracts.mjs';

export function renderCheckoutSummary(order) {
  assertMoneyCents(order.subtotalCents, 'order.subtotalCents');
  assertMoneyCents(order.discountCents, 'order.discountCents');
  assertMoneyCents(order.taxCents, 'order.taxCents');
  assertMoneyCents(order.shippingCents, 'order.shippingCents');
  assertMoneyCents(order.totalCents, 'order.totalCents');

  const formatted = {
    subtotal: formatCentsToUsd(order.subtotalCents),
    discount: formatCentsToUsd(order.discountCents),
    tax: formatCentsToUsd(order.taxCents),
    shipping: formatCentsToUsd(order.shippingCents),
    total: formatCentsToUsd(order.totalCents)
  };

  return {
    totalId: DOM_IDS.checkoutTotal,
    formatted,
    html: `<div id="${DOM_IDS.checkoutTotal}">${formatted.total}</div>`
  };
}
