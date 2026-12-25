import { assertMoneyCents } from '../contracts/contracts.mjs';

export const TAX_RATE = 0.10;
export const FREE_SHIPPING_THRESHOLD_CENTS = 5000;
export const STANDARD_SHIPPING_CENTS = 500;

export function calculateTaxAndShipping(subtotalAfterDiscountCents) {
  assertMoneyCents(subtotalAfterDiscountCents, 'subtotalAfterDiscountCents');
  const taxCents = Math.round(subtotalAfterDiscountCents * TAX_RATE);
  const shippingCents = subtotalAfterDiscountCents >= FREE_SHIPPING_THRESHOLD_CENTS
    ? 0
    : STANDARD_SHIPPING_CENTS;
  return { taxCents, shippingCents };
}
