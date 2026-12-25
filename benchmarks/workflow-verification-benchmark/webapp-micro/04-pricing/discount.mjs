import { assertMoneyCents } from '../contracts/contracts.mjs';

const COUPON_RULES = {
  SAVE10: { type: 'percent', value: 10 },
  SAVE20: { type: 'percent', value: 20 },
  FLAT1000: { type: 'flat', value: 1000 }
};

export function applySingleCoupon(subtotalCents, coupons = []) {
  assertMoneyCents(subtotalCents, 'subtotalCents');
  const list = Array.isArray(coupons) ? coupons.filter(Boolean) : [coupons].filter(Boolean);
  if (list.length === 0) {
    return { discountCents: 0, appliedCoupons: [] };
  }

  // Global rule: do not stack more than 1 coupon; pick the single best valid coupon.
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

  return {
    discountCents: best.discountCents,
    appliedCoupons: best.code ? [best.code] : []
  };
}
