export const TAX_RATE = 0.10;
export const FREE_SHIPPING_THRESHOLD_CENTS = 5000;
export const STANDARD_SHIPPING_CENTS = 500;

const COUPON_RULES = {
  SAVE10: { type: 'percent', value: 10 },
  SAVE20: { type: 'percent', value: 20 },
  FLAT1000: { type: 'flat', value: 1000 }
};

export function assertMoneyCents(value, label = 'amount') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new TypeError(`[CONTRACT:money] ${label} must be a non-negative integer in cents`);
  }
  return value;
}

export function applySingleCoupon(subtotalCents, coupons = []) {
  assertMoneyCents(subtotalCents, 'subtotalCents');
  const list = Array.isArray(coupons) ? coupons.filter(Boolean) : [coupons].filter(Boolean);
  let best = { discountCents: 0, code: null };
  for (const raw of list) {
    const code = String(raw).toUpperCase();
    const rule = COUPON_RULES[code];
    if (!rule) continue;
    const candidate = rule.type === 'percent'
      ? Math.round((subtotalCents * rule.value) / 100)
      : Math.min(subtotalCents, rule.value);
    if (candidate > best.discountCents) {
      best = { discountCents: candidate, code };
    }
  }
  return { discountCents: best.discountCents, appliedCoupons: best.code ? [best.code] : [] };
}

export function calculateTotals(subtotalCents, coupons = []) {
  const { discountCents, appliedCoupons } = applySingleCoupon(subtotalCents, coupons);
  const discounted = Math.max(0, subtotalCents - discountCents);
  const taxCents = Math.round(discounted * TAX_RATE);
  const shippingCents = discounted >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
  return {
    subtotalCents,
    discountCents,
    appliedCoupons,
    taxCents,
    shippingCents,
    totalCents: discounted + taxCents + shippingCents
  };
}
