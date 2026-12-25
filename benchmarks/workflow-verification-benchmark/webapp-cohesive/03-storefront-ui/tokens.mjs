export const Z_INDEX = Object.freeze({
  base: 0,
  navbar: 40,
  dropdown: 50,
  checkoutModal: 60,
  toast: 70
});

export const DOM_IDS = Object.freeze({
  headerCartBadge: 'hdr-cart-badge',
  navbar: 'hdr-navbar',
  checkoutModal: 'chk-modal',
  checkoutTotal: 'chk-total'
});

export function formatCentsToUsd(cents) {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new TypeError(`formatCentsToUsd expects non-negative integer cents, got ${cents}`);
  }
  return `$${(cents / 100).toFixed(2)}`;
}
