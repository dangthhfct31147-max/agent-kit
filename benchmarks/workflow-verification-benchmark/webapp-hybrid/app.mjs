import { assertUniqueDomIds, assertZIndexOrder } from './contracts/contracts.mjs';
import { createSession } from './01-auth-and-tokens/session.mjs';
import { filterProducts, getProductById, listProducts } from './02-commerce-core/products.mjs';
import { createCartStore, createEventBus } from './02-commerce-core/cart.mjs';
import { createCartBadge } from './03-storefront-ui/badge.mjs';
import { createNavbar } from './03-storefront-ui/navbar.mjs';
import { createCheckoutForm } from './03-storefront-ui/form.mjs';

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
