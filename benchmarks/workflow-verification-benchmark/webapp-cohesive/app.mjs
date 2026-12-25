import { createSession } from './02-auth-session/session.mjs';
import { filterProducts, getProductById, listProducts } from './01-commerce-core/products.mjs';
import { createCartStore, createEventBus } from './01-commerce-core/cart.mjs';
import { createHeader } from './03-storefront-ui/header.mjs';
import { createCheckoutUi } from './03-storefront-ui/checkout-ui.mjs';

export function createStorefrontApp() {
  const catalog = listProducts();
  const eventBus = createEventBus();
  const cart = createCartStore({
    eventBus,
    getProduct: (id) => getProductById(id, catalog)
  });
  const header = createHeader({ eventBus });
  const checkoutUi = createCheckoutUi();

  return {
    createSession,
    listProducts: () => listProducts(catalog),
    filterProducts: (criteria) => filterProducts(catalog, criteria),
    addToCart: (productId, quantity = 1) => cart.addItem(productId, quantity),
    removeFromCart: (productId) => cart.removeItem(productId),
    getCartSnapshot: () => cart.getSnapshot(),
    getHeaderState: () => ({
      navbarId: header.id,
      zIndex: header.zIndex,
      badge: header.getBadgeState(),
      html: header.render()
    }),
    checkout: ({ session, coupons = [] }) =>
      checkoutUi.submitAndRender({
        session,
        cartSnapshot: cart.getSnapshot(),
        coupons
      }),
    getUiMeta: () => ({
      navbarZIndex: header.zIndex,
      modalZIndex: checkoutUi.zIndex,
      domIds: [...header.getDomIds(), ...checkoutUi.getDomIds()]
    })
  };
}
