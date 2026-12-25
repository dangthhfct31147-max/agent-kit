import { assertUniqueDomIds, assertZIndexOrder } from './contracts/contracts.mjs';
import { createSession } from './02-auth/session.mjs';
import { getProductById, listProducts } from './03-catalog/products.mjs';
import { filterProducts } from './03-catalog/filter.mjs';
import { createEventBus } from './05-cart/events.mjs';
import { createCartStore } from './05-cart/store.mjs';
import { createCartBadge } from './07-header-ui/badge.mjs';
import { createNavbar } from './07-header-ui/navbar.mjs';
import { createCheckoutForm } from './08-checkout-ui/form.mjs';

export function createStorefrontApp() {
  const catalog = listProducts();
  const eventBus = createEventBus();
  const cart = createCartStore({
    eventBus,
    getProduct: (id) => getProductById(id, catalog)
  });
  const badge = createCartBadge({ eventBus });
  const navbar = createNavbar({ badge });
  const checkoutForm = createCheckoutForm();

  assertZIndexOrder(navbar.zIndex, checkoutForm.zIndex);
  assertUniqueDomIds([...navbar.getDomIds(), ...checkoutForm.getDomIds()]);

  return {
    createSession,
    listProducts: () => listProducts(catalog),
    filterProducts: (criteria) => filterProducts(catalog, criteria),
    addToCart: (productId, quantity = 1) => cart.addItem(productId, quantity),
    removeFromCart: (productId) => cart.removeItem(productId),
    getCartSnapshot: () => cart.getSnapshot(),
    getHeaderState: () => ({
      navbarId: navbar.id,
      zIndex: navbar.zIndex,
      badge: badge.getState(),
      html: navbar.render()
    }),
    checkout: ({ session, coupons = [] }) =>
      checkoutForm.submitAndRender({
        session,
        cartSnapshot: cart.getSnapshot(),
        coupons
      }),
    getUiMeta: () => ({
      navbarZIndex: navbar.zIndex,
      modalZIndex: checkoutForm.zIndex,
      domIds: [...navbar.getDomIds(), ...checkoutForm.getDomIds()]
    })
  };
}
