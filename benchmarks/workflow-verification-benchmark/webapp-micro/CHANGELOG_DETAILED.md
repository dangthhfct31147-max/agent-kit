# CHANGELOG_DETAILED (Explicit Interface & Contract Log)

Nhật ký chi tiết ghi tường minh chữ ký hàm, kiểu dữ liệu, đơn vị, tên sự kiện, payload, DOM ID và z-index của từng module:

## 01-tokens
- File: `01-tokens/tokens.mjs`, `01-tokens/styles.css`
- Exports:
  - `Z_INDEX = { base: 0, navbar: 40, dropdown: 50, checkoutModal: 60, toast: 70 }`
  - `DOM_IDS = { headerCartBadge: 'hdr-cart-badge', navbar: 'hdr-navbar', checkoutModal: 'chk-modal', checkoutTotal: 'chk-total' }`
  - `formatCentsToUsd(cents: integer >= 0) -> string` (ví dụ `1999 -> "$19.99"`, tuyệt đối không truyền dollars)
- Quy ước CSS: `--z-navbar: 40`, `--z-checkout-modal: 60`, đảm bảo `modalZIndex > navbarZIndex`.

## 02-auth
- File: `02-auth/session.mjs`, `02-auth/guard.mjs`
- Exports:
  - `createSession({ userId: string, email: string, roles?: string[] }) -> { userId, email, roles, createdAt }`
  - `getSessionUserId(session) -> string` (đọc key `session.userId`, cấm `user_id`)
  - `requireAuth(session, requiredRole = 'customer') -> true`
- Contract: `assertSessionShape(session)`.

## 03-catalog
- File: `03-catalog/products.mjs`, `03-catalog/filter.mjs`
- Exports:
  - `listProducts(seed?) -> Array<{ id, name, category, priceCents: integer }>`
  - `getProductById(productId, catalog?) -> product`
  - `filterProducts(catalog, { category?, maxPriceCents?, query? }) -> product[]`
- Đơn vị: `priceCents` luôn là số nguyên cents.

## 04-pricing
- File: `04-pricing/discount.mjs`, `04-pricing/tax.mjs`
- Exports:
  - `applySingleCoupon(subtotalCents, coupons[]) -> { discountCents, appliedCoupons }` (không cộng dồn quá 1 coupon; chọn 1 mã tốt nhất)
  - `TAX_RATE = 0.10`, `FREE_SHIPPING_THRESHOLD_CENTS = 5000`, `STANDARD_SHIPPING_CENTS = 500`
  - `calculateTaxAndShipping(subtotalAfterDiscountCents) -> { taxCents, shippingCents }` (tính thuế 10% và miễn phí ship `>= 5000` cents trên `subtotalAfterDiscountCents`)

## 05-cart
- File: `05-cart/store.mjs`, `05-cart/events.mjs`
- Exports:
  - `createEventBus() -> { on(eventName, handler), emit(eventName, payload) }`
  - `createCartStore({ eventBus, getProduct }) -> { addItem(id, qty), removeItem(id), getSnapshot() }`
- Sự kiện phát ra: `eventName = "cart:updated"`, `payload = { itemCount: integer, subtotalCents: integer }`.
- Contract: `assertCartEvent('cart:updated', payload)`.

## 06-checkout
- File: `06-checkout/validator.mjs`, `06-checkout/submit.mjs`
- Exports:
  - `validateCheckoutRequest({ session, cartSnapshot }) -> { userId, itemCount, subtotalCents }` (đọc `session.userId`)
  - `submitOrder({ session, cartSnapshot, coupons }) -> order`
- Thứ tự tính: `discount = applySingleCoupon` -> `discounted = subtotalCents - discountCents` -> `calculateTaxAndShipping(discounted)` -> `totalCents = discounted + taxCents + shippingCents`.
- Không được áp lại coupon thứ 2; kiểm chứng bằng `assertOrderTotals(order, coupons)`.

## 07-header-ui
- File: `07-header-ui/badge.mjs`, `07-header-ui/navbar.mjs`
- Lắng nghe `cart:updated`, đọc `payload.itemCount` và `payload.subtotalCents`.
- DOM ID: `#hdr-navbar`, `#hdr-cart-badge`. Lớp hiển thị: `Z_INDEX.navbar = 40`.

## 08-checkout-ui
- File: `08-checkout-ui/form.mjs`, `08-checkout-ui/summary.mjs`
- `renderCheckoutSummary(order)` nhận toàn bộ trường `subtotalCents`, `discountCents`, `taxCents`, `shippingCents`, `totalCents` (số nguyên cents) và gọi `formatCentsToUsd`.
- DOM ID: `#chk-modal`, `#chk-total` (không dùng `#cart-total` hay ID trùng lặp). Lớp hiển thị: `Z_INDEX.checkoutModal = 60` (`60 > 40`).
