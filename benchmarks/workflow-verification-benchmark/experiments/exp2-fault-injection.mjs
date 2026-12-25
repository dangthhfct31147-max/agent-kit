import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import {
  assertCartEvent,
  assertMoneyCents,
  assertOrderTotals,
  assertSessionShape,
  assertUniqueDomIds,
  assertZIndexOrder
} from '../webapp-micro/contracts/contracts.mjs';
import { createEventBus } from '../webapp-micro/05-cart/events.mjs';
import { applySingleCoupon } from '../webapp-micro/04-pricing/discount.mjs';
import { calculateTaxAndShipping } from '../webapp-micro/04-pricing/tax.mjs';
import { DOM_IDS, Z_INDEX } from '../webapp-micro/01-tokens/tokens.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MICRO_DIR = path.resolve(__dirname, '..', 'webapp-micro');

function containsAll(corpus, terms) {
  const lower = corpus.toLowerCase();
  return terms.every((t) => lower.includes(t.toLowerCase()));
}

export function runExp2() {
  const globalRules = fs.readFileSync(path.join(MICRO_DIR, 'GLOBAL_RULES.md'), 'utf8');
  const compactLog = fs.readFileSync(path.join(MICRO_DIR, 'CHANGELOG_COMPACT.md'), 'utf8');
  const memoryNotes = fs.readFileSync(path.join(MICRO_DIR, 'MEMORY_NOTES.md'), 'utf8');
  const detailedLog = fs.readFileSync(path.join(MICRO_DIR, 'CHANGELOG_DETAILED.md'), 'utf8');

  const compactCorpus = `${globalRules}\n${compactLog}\n${memoryNotes}`;
  const detailedCorpus = `${globalRules}\n${detailedLog}`;

  const cases = [
    {
      id: 'F1_UNIT_MISMATCH',
      title: 'UI summary hiểu nhầm cents thành dollars ($1999.00 thay vì $19.99)',
      silentFailure: true,
      requiredContractTerms: ['formatCentsToUsd', 'totalCents', 'tuyệt đối không truyền dollars'],
      runLocalUnit() {
        // Local UI snapshot test written assuming dollars renders cleanly without throwing.
        const renderBuggy = (amount) => `$${Number(amount).toFixed(2)}`;
        return renderBuggy(19.99) === '$19.99';
      },
      runIntegration() {
        const renderBuggy = (amount) => `$${Number(amount).toFixed(2)}`;
        const actual = renderBuggy(1999);
        assert.equal(actual, '$19.99');
      },
      runContractCheck() {
        // Contract requires passing integer cents through formatCentsToUsd(order.totalCents)
        assertMoneyCents(1999, 'order.totalCents');
        const renderBuggy = (amount) => `$${Number(amount).toFixed(2)}`;
        const actual = renderBuggy(1999);
        if (actual !== '$19.99') {
          throw new TypeError(`[CONTRACT:ui-unit] expected "$19.99" for 1999 cents, got "${actual}"`);
        }
      }
    },
    {
      id: 'F2_SCHEMA_DRIFT',
      title: 'checkout/validator đọc session.user_id thay vì session.userId',
      silentFailure: false,
      requiredContractTerms: ['session.userId', 'cấm `user_id`', 'assertSessionShape'],
      runLocalUnit() {
        // Unit test written by the same checkout sub-context mocks { user_id }
        const validateBuggy = (session) => {
          if (!session?.user_id) throw new Error('missing user');
          return { userId: session.user_id };
        };
        return validateBuggy({ user_id: 'u-local' }).userId === 'u-local';
      },
      runIntegration() {
        const realSession = { userId: 'u-202', roles: ['customer'] };
        const validateBuggy = (session) => {
          if (!session?.user_id) throw new Error('missing user');
          return { userId: session.user_id };
        };
        validateBuggy(realSession);
      },
      runContractCheck() {
        assertSessionShape({ user_id: 'u-local', roles: ['customer'] });
      }
    },
    {
      id: 'F3_EVENT_MISMATCH',
      title: 'header-ui/badge nghe sự kiện cart:changed và đọc totalItems',
      silentFailure: true,
      requiredContractTerms: ['cart:updated', 'itemCount', 'subtotalCents'],
      runLocalUnit() {
        // Unit test written locally emits cart:changed with { totalItems }
        const bus = createEventBus();
        let count = 0;
        bus.on('cart:changed', (p) => { count = p.totalItems; });
        bus.emit('cart:changed', { totalItems: 2 });
        return count === 2;
      },
      runIntegration() {
        const bus = createEventBus();
        let count = 0;
        bus.on('cart:changed', (p) => { count = p.totalItems; });
        bus.emit('cart:updated', { itemCount: 2, subtotalCents: 3998 });
        assert.equal(count, 2);
      },
      runContractCheck() {
        assertCartEvent('cart:changed', { totalItems: 2 });
      }
    },
    {
      id: 'F4_CROSS_CUTTING_TAX_ORDER',
      title: 'checkout/submit tính thuế và ngưỡng free shipping trước khi giảm giá',
      silentFailure: true,
      requiredContractTerms: ['subtotalAfterDiscountCents', 'calculateTaxAndShipping', 'assertOrderTotals'],
      runLocalUnit() {
        // Local test without coupon passes identically whether tax is before or after discount.
        const subtotal = 6000;
        const { discountCents } = applySingleCoupon(subtotal, []);
        const { taxCents, shippingCents } = calculateTaxAndShipping(subtotal);
        return discountCents === 0 && taxCents === 600 && shippingCents === 0;
      },
      runIntegration() {
        const subtotal = 6000;
        const { discountCents } = applySingleCoupon(subtotal, ['SAVE20']); // 1200 -> discounted 4800
        const { taxCents, shippingCents } = calculateTaxAndShipping(subtotal); // BUG: uses 6000
        const buggyOrder = {
          subtotalCents: subtotal,
          discountCents,
          taxCents,
          shippingCents,
          totalCents: (subtotal - discountCents) + taxCents + shippingCents
        };
        assert.equal(buggyOrder.taxCents, 480);
        assert.equal(buggyOrder.shippingCents, 500);
      },
      runContractCheck() {
        const subtotal = 6000;
        const { discountCents, appliedCoupons } = applySingleCoupon(subtotal, ['SAVE20']);
        const { taxCents, shippingCents } = calculateTaxAndShipping(subtotal);
        assertOrderTotals({
          subtotalCents: subtotal,
          discountCents,
          appliedCoupons,
          taxCents,
          shippingCents,
          totalCents: (subtotal - discountCents) + taxCents + shippingCents
        }, ['SAVE20']);
      }
    },
    {
      id: 'F5_CSS_ZINDEX_DOM_COLLISION',
      title: 'checkout modal z-index: 30 (< navbar 40) và trùng DOM ID #cart-total',
      silentFailure: true,
      requiredContractTerms: ['Z_INDEX.checkoutModal = 60', 'chk-total', 'không dùng `#cart-total`'],
      runLocalUnit() {
        // Isolated modal renders fine without navbar present.
        const modal = { zIndex: 30, ids: ['chk-modal', 'cart-total'] };
        return modal.zIndex > 0 && new Set(modal.ids).size === modal.ids.length;
      },
      runIntegration() {
        const navbarZ = Z_INDEX.navbar; // 40
        const modalZ = 30;
        assert.ok(modalZ > navbarZ);
        const allIds = [DOM_IDS.navbar, 'cart-total', 'chk-modal', 'cart-total'];
        assert.equal(new Set(allIds).size, allIds.length);
      },
      runContractCheck() {
        assertZIndexOrder(Z_INDEX.navbar, 30);
        assertUniqueDomIds([DOM_IDS.navbar, 'cart-total', 'chk-modal', 'cart-total']);
      }
    },
    {
      id: 'F6_RAG_LOCAL_BLINDNESS',
      title: 'checkout/submit cộng dồn coupon thứ 2 vì RAG cục bộ không thấy luật pricing',
      silentFailure: true,
      requiredContractTerms: ['Không được áp lại coupon thứ 2', 'applySingleCoupon', 'assertOrderTotals'],
      runLocalUnit() {
        // Local checkout unit test checks single coupon SAVE10.
        const r = applySingleCoupon(6000, ['SAVE10']);
        return r.appliedCoupons.length === 1 && r.discountCents === 600;
      },
      runIntegration() {
        const subtotal = 6000;
        const first = applySingleCoupon(subtotal, ['SAVE20']); // 1200
        const second = applySingleCoupon(subtotal - first.discountCents, ['SAVE10']); // BUG: stacked 480
        const applied = [...first.appliedCoupons, ...second.appliedCoupons];
        assert.equal(applied.length, 1);
      },
      runContractCheck() {
        const subtotal = 6000;
        const first = applySingleCoupon(subtotal, ['SAVE20']);
        const second = applySingleCoupon(subtotal - first.discountCents, ['SAVE10']);
        const discountCents = first.discountCents + second.discountCents;
        const discounted = subtotal - discountCents;
        const { taxCents, shippingCents } = calculateTaxAndShipping(discounted);
        assertOrderTotals({
          subtotalCents: subtotal,
          discountCents,
          appliedCoupons: [...first.appliedCoupons, ...second.appliedCoupons],
          taxCents,
          shippingCents,
          totalCents: discounted + taxCents + shippingCents
        }, ['SAVE20', 'SAVE10']);
      }
    }
  ];

  const results = cases.map((c) => {
    const localUnitTestPass = Boolean(c.runLocalUnit());
    let integrationTestPass = true;
    try {
      c.runIntegration();
    } catch {
      integrationTestPass = false;
    }

    let contractCaught = false;
    let contractError = '';
    try {
      c.runContractCheck();
    } catch (err) {
      contractCaught = true;
      contractError = err.message;
    }

    const detectableFromCompactChangelog = containsAll(compactCorpus, c.requiredContractTerms);
    const detectableFromDetailedChangelog = containsAll(detailedCorpus, c.requiredContractTerms);

    return {
      id: c.id,
      title: c.title,
      silentFailure: c.silentFailure,
      localUnitTestPass,
      integrationTestPass,
      detectableFromCompactChangelog,
      detectableFromDetailedChangelog,
      caughtByContractCheck: contractCaught,
      contractError
    };
  });

  const total = results.length;
  return {
    totalFaults: total,
    localUnitPassCount: results.filter((r) => r.localUnitTestPass).length,
    integrationFailCount: results.filter((r) => !r.integrationTestPass).length,
    silentFailureCount: results.filter((r) => r.silentFailure).length,
    detectableFromCompactCount: results.filter((r) => r.detectableFromCompactChangelog).length,
    detectableFromDetailedCount: results.filter((r) => r.detectableFromDetailedChangelog).length,
    caughtByContractCount: results.filter((r) => r.caughtByContractCheck).length,
    compactBlindRate: Number(((total - results.filter((r) => r.detectableFromCompactChangelog).length) / total).toFixed(3)),
    detailedBlindRate: Number(((total - results.filter((r) => r.detectableFromDetailedChangelog).length) / total).toFixed(3)),
    cases: results
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(runExp2(), null, 2));
}
