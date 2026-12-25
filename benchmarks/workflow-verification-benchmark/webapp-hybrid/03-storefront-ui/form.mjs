import { DOM_IDS, Z_INDEX } from '../01-auth-and-tokens/tokens.mjs';
import { submitOrder } from '../02-commerce-core/checkout.mjs';
import { renderCheckoutSummary } from './summary.mjs';

export function createCheckoutForm() {
  return {
    id: DOM_IDS.checkoutModal,
    zIndex: Z_INDEX.checkoutModal,
    getDomIds: () => [DOM_IDS.checkoutModal, DOM_IDS.checkoutTotal],
    submitAndRender({ session, cartSnapshot, coupons = [] }) {
      const order = submitOrder({ session, cartSnapshot, coupons });
      const summary = renderCheckoutSummary(order);
      return {
        order,
        summary,
        modalId: DOM_IDS.checkoutModal,
        zIndex: Z_INDEX.checkoutModal,
        html: `<section id="${DOM_IDS.checkoutModal}" style="z-index:${Z_INDEX.checkoutModal}">${summary.html}</section>`
      };
    }
  };
}
