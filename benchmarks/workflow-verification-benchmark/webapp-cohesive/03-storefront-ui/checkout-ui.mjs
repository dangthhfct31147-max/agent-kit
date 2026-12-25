import { DOM_IDS, Z_INDEX, formatCentsToUsd } from './tokens.mjs';
import { submitOrder } from '../01-commerce-core/checkout.mjs';

export function createCheckoutUi() {
  return {
    id: DOM_IDS.checkoutModal,
    zIndex: Z_INDEX.checkoutModal,
    getDomIds: () => [DOM_IDS.checkoutModal, DOM_IDS.checkoutTotal],
    submitAndRender({ session, cartSnapshot, coupons = [] }) {
      const order = submitOrder({ session, cartSnapshot, coupons });
      const formatted = {
        subtotal: formatCentsToUsd(order.subtotalCents),
        discount: formatCentsToUsd(order.discountCents),
        tax: formatCentsToUsd(order.taxCents),
        shipping: formatCentsToUsd(order.shippingCents),
        total: formatCentsToUsd(order.totalCents)
      };
      return {
        order,
        summary: {
          totalId: DOM_IDS.checkoutTotal,
          formatted,
          html: `<div id="${DOM_IDS.checkoutTotal}">${formatted.total}</div>`
        },
        modalId: DOM_IDS.checkoutModal,
        zIndex: Z_INDEX.checkoutModal,
        html: `<section id="${DOM_IDS.checkoutModal}" style="z-index:${Z_INDEX.checkoutModal}"><div id="${DOM_IDS.checkoutTotal}">${formatted.total}</div></section>`
      };
    }
  };
}
