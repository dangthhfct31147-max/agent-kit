import { DOM_IDS } from '../01-auth-and-tokens/tokens.mjs';
import { assertCartEvent } from '../contracts/contracts.mjs';

export function createCartBadge({ eventBus }) {
  const state = {
    id: DOM_IDS.headerCartBadge,
    itemCount: 0,
    subtotalCents: 0
  };

  const unsubscribe = eventBus.on('cart:updated', (payload) => {
    assertCartEvent('cart:updated', payload);
    state.itemCount = payload.itemCount;
    state.subtotalCents = payload.subtotalCents;
  });

  return {
    getId: () => state.id,
    getState: () => ({ ...state }),
    render: () => `<span id="${state.id}" data-count="${state.itemCount}">${state.itemCount}</span>`,
    dispose: unsubscribe
  };
}
