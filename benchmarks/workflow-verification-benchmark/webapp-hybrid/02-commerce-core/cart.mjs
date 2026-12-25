import { assertCartEvent, assertMoneyCents } from '../contracts/contracts.mjs';

export function createEventBus() {
  const listeners = new Map();
  return {
    on(eventName, handler) {
      if (!listeners.has(eventName)) listeners.set(eventName, new Set());
      listeners.get(eventName).add(handler);
      return () => listeners.get(eventName)?.delete(handler);
    },
    emit(eventName, payload) {
      const handlers = listeners.get(eventName);
      if (!handlers) return;
      for (const handler of handlers) handler(payload);
    }
  };
}

export function createCartStore({ eventBus, getProduct }) {
  const items = new Map();

  function getSnapshot() {
    const list = [];
    let itemCount = 0;
    let subtotalCents = 0;
    for (const entry of items.values()) {
      assertMoneyCents(entry.priceCents, `cart.${entry.productId}.priceCents`);
      const lineTotalCents = entry.priceCents * entry.quantity;
      itemCount += entry.quantity;
      subtotalCents += lineTotalCents;
      list.push({ ...entry, lineTotalCents });
    }
    return { items: list, itemCount, subtotalCents };
  }

  function notify() {
    const snap = getSnapshot();
    const payload = { itemCount: snap.itemCount, subtotalCents: snap.subtotalCents };
    assertCartEvent('cart:updated', payload);
    eventBus.emit('cart:updated', payload);
    return snap;
  }

  return {
    addItem(productId, quantity = 1) {
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new RangeError(`quantity must be a positive integer, got ${quantity}`);
      }
      const product = getProduct(productId);
      const existing = items.get(product.id);
      if (existing) existing.quantity += quantity;
      else items.set(product.id, { productId: product.id, name: product.name, priceCents: product.priceCents, quantity });
      return notify();
    },
    removeItem(productId) {
      items.delete(productId);
      return notify();
    },
    getSnapshot
  };
}
