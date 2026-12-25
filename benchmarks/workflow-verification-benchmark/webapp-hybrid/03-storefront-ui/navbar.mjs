import { DOM_IDS, Z_INDEX } from '../01-auth-and-tokens/tokens.mjs';

export function createNavbar({ badge }) {
  return {
    id: DOM_IDS.navbar,
    zIndex: Z_INDEX.navbar,
    getDomIds: () => [DOM_IDS.navbar, badge.getId()],
    render: () => `<nav id="${DOM_IDS.navbar}" style="z-index:${Z_INDEX.navbar}">${badge.render()}</nav>`
  };
}
