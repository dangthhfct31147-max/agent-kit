import { assertSessionShape, assertMoneyCents } from '../contracts/contracts.mjs';

export function validateCheckoutRequest({ session, cartSnapshot }) {
  assertSessionShape(session);
  if (!cartSnapshot || !Array.isArray(cartSnapshot.items) || cartSnapshot.items.length === 0) {
    throw new Error('CHECKOUT_EMPTY_CART: cart must contain at least one item');
  }
  assertMoneyCents(cartSnapshot.subtotalCents, 'cartSnapshot.subtotalCents');
  return {
    userId: session.userId,
    itemCount: cartSnapshot.itemCount,
    subtotalCents: cartSnapshot.subtotalCents
  };
}
