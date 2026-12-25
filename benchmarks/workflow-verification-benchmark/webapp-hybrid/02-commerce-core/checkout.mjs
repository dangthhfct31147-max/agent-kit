import { assertMoneyCents, assertOrderTotals, assertSessionShape } from '../contracts/contracts.mjs';
import { requireAuth } from '../01-auth-and-tokens/guard.mjs';
import { applySingleCoupon } from './pricing.mjs';
import { calculateTaxAndShipping } from './pricing.mjs';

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

export function submitOrder({ session, cartSnapshot, coupons = [] }) {
  requireAuth(session, 'customer');
  const validated = validateCheckoutRequest({ session, cartSnapshot });

  const { discountCents, appliedCoupons } = applySingleCoupon(validated.subtotalCents, coupons);
  const subtotalAfterDiscountCents = Math.max(0, validated.subtotalCents - discountCents);
  const { taxCents, shippingCents } = calculateTaxAndShipping(subtotalAfterDiscountCents);
  const totalCents = subtotalAfterDiscountCents + taxCents + shippingCents;

  const order = {
    orderId: `ord-${Date.now()}-${validated.itemCount}`,
    userId: validated.userId,
    items: cartSnapshot.items.map((item) => ({ ...item })),
    subtotalCents: validated.subtotalCents,
    discountCents,
    appliedCoupons,
    taxCents,
    shippingCents,
    totalCents
  };

  return assertOrderTotals(order, coupons);
}
