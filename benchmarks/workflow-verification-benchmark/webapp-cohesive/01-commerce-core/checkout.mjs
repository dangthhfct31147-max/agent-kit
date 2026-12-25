import { requireAuth } from '../02-auth-session/guard.mjs';
import { calculateTotals } from './pricing.mjs';

export function submitOrder({ session, cartSnapshot, coupons = [] }) {
  requireAuth(session, 'customer');
  if (!cartSnapshot || !Array.isArray(cartSnapshot.items) || cartSnapshot.items.length === 0) {
    throw new Error('CHECKOUT_EMPTY_CART: cart must contain at least one item');
  }
  const totals = calculateTotals(cartSnapshot.subtotalCents, coupons);
  return {
    orderId: `ord-${Date.now()}-${cartSnapshot.itemCount}`,
    userId: session.userId,
    items: cartSnapshot.items.map((item) => ({ ...item })),
    ...totals
  };
}
