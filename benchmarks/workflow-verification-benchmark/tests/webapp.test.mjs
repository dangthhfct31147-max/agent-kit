import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createStorefrontApp as createMicroApp } from '../webapp-micro/app.mjs';
import { createStorefrontApp as createCohesiveApp } from '../webapp-cohesive/app.mjs';
import { createStorefrontApp as createHybridApp } from '../webapp-hybrid/app.mjs';

const IMPLEMENTATIONS = [
  { name: 'webapp-micro', createApp: createMicroApp },
  { name: 'webapp-cohesive', createApp: createCohesiveApp },
  { name: 'webapp-hybrid', createApp: createHybridApp }
];

for (const { name, createApp } of IMPLEMENTATIONS) {
  describe(`Storefront integration (${name})`, () => {
    it('creates valid session with userId and rejects missing userId', () => {
      const app = createApp();
      const session = app.createSession({ userId: 'u-101', email: 'buyer@example.com' });
      assert.equal(session.userId, 'u-101');
      assert.throws(() => app.createSession({ user_id: 'u-101', email: 'bad@example.com' }));
    });

    it('lists and filters catalog items stored in integer cents', () => {
      const app = createApp();
      const products = app.listProducts();
      assert.ok(products.length >= 4);
      for (const p of products) {
        assert.ok(Number.isInteger(p.priceCents));
      }
      const cheap = app.filterProducts({ maxPriceCents: 2000 });
      assert.equal(cheap.length, 2);
    });

    it('updates header cart badge via cart:updated event when items change', () => {
      const app = createApp();
      app.addToCart('sku-mug', 2);
      const header = app.getHeaderState();
      assert.equal(header.badge.id, 'hdr-cart-badge');
      assert.equal(header.badge.itemCount, 2);
      assert.equal(header.badge.subtotalCents, 3998);
      assert.match(header.html, /id="hdr-cart-badge"/);
    });

    it('applies single best coupon, calculates tax & shipping threshold after discount, and renders USD', () => {
      const app = createApp();
      const session = app.createSession({ userId: 'u-202', email: 'vip@example.com' });
      // subtotal = 6000 cents ($60.00). SAVE20 = 1200 cents -> discounted = 4800 (< 5000, so shipping = 500).
      // tax = round(4800 * 0.10) = 480. total = 4800 + 480 + 500 = 5780 ($57.80).
      app.addToCart('sku-keyboard', 1);
      const result = app.checkout({ session, coupons: ['SAVE10', 'SAVE20'] });
      assert.deepEqual(result.order.appliedCoupons, ['SAVE20']);
      assert.equal(result.order.subtotalCents, 6000);
      assert.equal(result.order.discountCents, 1200);
      assert.equal(result.order.taxCents, 480);
      assert.equal(result.order.shippingCents, 500);
      assert.equal(result.order.totalCents, 5780);
      assert.equal(result.summary.formatted.total, '$57.80');
      assert.equal(result.summary.totalId, 'chk-total');
    });

    it('grants free shipping when subtotal after discount >= 5000 cents', () => {
      const app = createApp();
      const session = app.createSession({ userId: 'u-303', email: 'free@example.com' });
      // subtotal = 6000 cents, SAVE10 = 600 -> discounted = 5400 (>= 5000 => shipping = 0)
      // tax = 540 -> total = 5940 ($59.40)
      app.addToCart('sku-keyboard', 1);
      const result = app.checkout({ session, coupons: ['SAVE10'] });
      assert.equal(result.order.shippingCents, 0);
      assert.equal(result.order.taxCents, 540);
      assert.equal(result.order.totalCents, 5940);
      assert.equal(result.summary.formatted.total, '$59.40');
    });

    it('maintains navbar/modal z-index ordering and unique DOM IDs', () => {
      const app = createApp();
      const meta = app.getUiMeta();
      assert.ok(meta.modalZIndex > meta.navbarZIndex);
      assert.equal(meta.navbarZIndex, 40);
      assert.equal(meta.modalZIndex, 60);
      assert.equal(new Set(meta.domIds).size, meta.domIds.length);
    });
  });
}
