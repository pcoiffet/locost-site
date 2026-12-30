// Illustrations des rôles : un trait clair sur fond sombre, dessiné pour ce jeu. Couleur = celle du texte autour.
const trait = corps => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;

export const DESSINS = {
  loup: trait(`<path d="M13 10l10 15 9-4 9 4 10-15-2 22-6 12-11 12-11-12-6-12z"/><path d="M23 33l6 3M41 33l-6 3"/><path d="M29 46l3 3 3-3"/><path d="M20 24l-3-6M44 24l3-6" stroke-width="1.4" opacity=".6"/>`),
  voyante: trait(`<circle cx="32" cy="28" r="18"/><path d="M19 52h26l-4-7H23z"/><path d="M21 28q11-9 22 0-11 9-22 0z"/><circle cx="32" cy="28" r="3.2" fill="currentColor"/><path d="M24 16q3-3 7-3.5" stroke-width="1.4" opacity=".6"/>`),
  sorciere: trait(`<path d="M27 7h10M29 7v13L17 43a10 10 0 0 0 9 14h12a10 10 0 0 0 9-14L35 20V7"/><path d="M20 40h24"/><circle cx="28" cy="48" r="2.4"/><circle cx="36" cy="45" r="1.6"/><circle cx="33" cy="52" r="1.2"/>`),
  chasseur: trait(`<circle cx="32" cy="32" r="19"/><circle cx="32" cy="32" r="9" stroke-width="1.4" opacity=".7"/><path d="M32 6v14M32 44v14M6 32h14M44 32h14"/><circle cx="32" cy="32" r="1.6" fill="currentColor"/>`),
  villageois: trait(`<path d="M32 58V24"/><path d="M20 8v9q0 7 12 7t12-7V8M32 8v16"/><path d="M27 58h10" stroke-width="1.4" opacity=".7"/>`),
};
