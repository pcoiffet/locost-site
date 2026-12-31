// Illustrations des rôles : un trait clair sur fond sombre, dessiné pour ce jeu. Couleur = celle du texte autour.
const trait = corps => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;

export const DESSINS = {
  loup: trait(`<path d="M13 10l10 15 9-4 9 4 10-15-2 22-6 12-11 12-11-12-6-12z"/><path d="M23 33l6 3M41 33l-6 3"/><path d="M29 46l3 3 3-3"/><path d="M20 24l-3-6M44 24l3-6" stroke-width="1.4" opacity=".6"/>`),
  voyante: trait(`<circle cx="32" cy="28" r="18"/><path d="M19 52h26l-4-7H23z"/><path d="M21 28q11-9 22 0-11 9-22 0z"/><circle cx="32" cy="28" r="3.2" fill="currentColor"/><path d="M24 16q3-3 7-3.5" stroke-width="1.4" opacity=".6"/>`),
  sorciere: trait(`<path d="M27 7h10M29 7v13L17 43a10 10 0 0 0 9 14h12a10 10 0 0 0 9-14L35 20V7"/><path d="M20 40h24"/><circle cx="28" cy="48" r="2.4"/><circle cx="36" cy="45" r="1.6"/><circle cx="33" cy="52" r="1.2"/>`),
  chasseur: trait(`<circle cx="32" cy="32" r="19"/><circle cx="32" cy="32" r="9" stroke-width="1.4" opacity=".7"/><path d="M32 6v14M32 44v14M6 32h14M44 32h14"/><circle cx="32" cy="32" r="1.6" fill="currentColor"/>`),
  cupidon: trait(`<path d="M20 8c22 4 34 22 30 46"/><path d="M20 8L50 54" stroke-width="1.4" opacity=".7"/><path d="M10 48L46 22M46 22l-9 1M46 22l-3 8"/><path d="M10 48l-2-7M10 48l7 2"/><path d="M14 22c-4-6-10 0-6 5l6 6 6-6c4-5-2-11-6-5z"/>`),
  salvateur: trait(`<path d="M32 7l20 7v17c0 13-8 21-20 27C20 52 12 44 12 31V14z"/><path d="M32 18v26M22 29h20"/><path d="M32 13l14 5" stroke-width="1.4" opacity=".6"/>`),
  idiot: trait(`<path d="M22 40L32 14l10 26z"/><path d="M25 25C17 22 12 12 14 6c7 2 13 8 15 12M39 25c8-3 13-13 11-19-7 2-13 8-15 12"/><path d="M14 44q18 8 36 0"/><path d="M24 54q8 6 16 0"/>`),
  ancien: trait(`<path d="M20 26a12 12 0 0 1 24 0v6a12 12 0 0 1-24 0z"/><path d="M20 34c-2 14 4 20 12 24 8-4 14-10 12-24"/><path d="M26 28h3M35 28h3M28 38q4-3 8 0"/><path d="M39 18l-7 10M42 21l-5 8" stroke-width="1.4" opacity=".7"/>`),
  corbeau: trait(`<path d="M8 24l13-4c2-8 12-11 18-5 4 4 4 9 8 14l10 14-15-4c-5 5-13 6-18 1-5-4-6-10-5-16z"/><circle cx="29" cy="19" r="1.6" fill="currentColor"/><path d="M28 42l-2 14M35 42l1 14M21 56h9M32 56h9"/><path d="M33 26c1 6 5 10 11 12" stroke-width="1.4" opacity=".7"/>`),
  villageois: trait(`<path d="M32 58V24"/><path d="M20 8v9q0 7 12 7t12-7V8M32 8v16"/><path d="M27 58h10" stroke-width="1.4" opacity=".7"/>`),
};
