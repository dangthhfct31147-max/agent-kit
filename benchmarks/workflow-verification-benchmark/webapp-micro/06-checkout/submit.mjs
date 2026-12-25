import { assertOrderTotals } from '../contracts/contracts.mjs';
import { applySingleCoupon } from '../04-pricing/discount.mjs';
import { calculateTaxAndShipping } from '../04-pricing/tax.mjs';
import { requireAuth } from '../02-auth/guard.mjs';
import { validateCheckoutRequest } from './validator.mjs';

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
