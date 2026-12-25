import { DOM_IDS, Z_INDEX } from './tokens.mjs';

export function createHeader({ eventBus }) {
  const state = {
    id: DOM_IDS.headerCartBadge,
    itemCount: 0,
    subtotalCents: 0
  };
  eventBus.on('cart:updated', (payload) => {
    state.itemCount = payload.itemCount;
    state.subtotalCents = payload.subtotalCents;
  });
  return {
    id: DOM_IDS.navbar,
    zIndex: Z_INDEX.navbar,
    getDomIds: () => [DOM_IDS.navbar, DOM_IDS.headerCartBadge],
    getBadgeState: () => ({ ...state }),
    render: () => `<nav id="${DOM_IDS.navbar}" style="z-index:${Z_INDEX.navbar}"><span id="${state.id}" data-count="${state.itemCount}">${state.itemCount}</span></nav>`
  };
}
