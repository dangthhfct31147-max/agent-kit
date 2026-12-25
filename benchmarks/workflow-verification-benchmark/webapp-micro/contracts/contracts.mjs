/**
 * Runtime contract validators shared across all storefront modules.
 */

export function assertMoneyCents(value, label = 'amount') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new TypeError(`[CONTRACT:money] ${label} must be a non-negative integer in cents, got ${JSON.stringify(value)}`);
  }
  return value;
}

export function assertSessionShape(session) {
  if (!session || typeof session !== 'object') {
    throw new TypeError('[CONTRACT:session] session must be an object');
  }
  if (typeof session.userId !== 'string' || session.userId.trim() === '') {
    throw new TypeError(`[CONTRACT:session] session.userId must be a non-empty string, keys=${Object.keys(session).join(',')}`);
  }
  if (!Array.isArray(session.roles)) {
    throw new TypeError('[CONTRACT:session] session.roles must be an array');
  }
  return session;
}

export function assertCartEvent(eventName, payload) {
  if (eventName !== 'cart:updated') {
    throw new TypeError(`[CONTRACT:event] expected eventName "cart:updated", got ${JSON.stringify(eventName)}`);
  }
  if (!payload || !Number.isInteger(payload.itemCount) || payload.itemCount < 0) {
    throw new TypeError(`[CONTRACT:event] payload.itemCount must be a non-negative integer, got ${JSON.stringify(payload)}`);
  }
  assertMoneyCents(payload.subtotalCents, 'payload.subtotalCents');
  return payload;
}

export function assertZIndexOrder(navbarZIndex, modalZIndex) {
  if (!Number.isInteger(navbarZIndex) || !Number.isInteger(modalZIndex)) {
    throw new TypeError('[CONTRACT:ui] z-index values must be integers');
  }
  if (modalZIndex <= navbarZIndex) {
    throw new TypeError(`[CONTRACT:ui] modal z-index (${modalZIndex}) must be strictly greater than navbar z-index (${navbarZIndex})`);
  }
  return true;
}

export function assertUniqueDomIds(ids) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) {
      throw new TypeError(`[CONTRACT:dom] duplicate DOM id detected: ${id}`);
    }
    seen.add(id);
  }
  return true;
}

export function assertOrderTotals(order, coupons = []) {
  if (!order || typeof order !== 'object') {
    throw new TypeError('[CONTRACT:order] order must be an object');
  }
  assertMoneyCents(order.subtotalCents, 'order.subtotalCents');
  assertMoneyCents(order.discountCents, 'order.discountCents');
  assertMoneyCents(order.taxCents, 'order.taxCents');
  assertMoneyCents(order.shippingCents, 'order.shippingCents');
  assertMoneyCents(order.totalCents, 'order.totalCents');

  const discounted = Math.max(0, order.subtotalCents - order.discountCents);
  const expectedTax = Math.round(discounted * 0.10);
  const expectedShipping = discounted >= 5000 ? 0 : 500;
  const expectedTotal = discounted + expectedTax + expectedShipping;

  if (Array.isArray(coupons) && coupons.length > 1 && order.appliedCoupons && order.appliedCoupons.length > 1) {
    throw new TypeError(`[CONTRACT:discount] coupon stacking forbidden, applied=${order.appliedCoupons.join(',')}`);
  }
  if (order.taxCents !== expectedTax) {
    throw new TypeError(`[CONTRACT:tax] expected taxCents=${expectedTax} (10% after discount), got ${order.taxCents}`);
  }
  if (order.shippingCents !== expectedShipping) {
    throw new TypeError(`[CONTRACT:shipping] expected shippingCents=${expectedShipping} (threshold 5000 after discount), got ${order.shippingCents}`);
  }
  if (order.totalCents !== expectedTotal) {
    throw new TypeError(`[CONTRACT:order] expected totalCents=${expectedTotal}, got ${order.totalCents}`);
  }
  return order;
}
