// Avatars de l'Undercover : petites têtes rondes dessinées en SVG, 8 couleurs × 6 visages = 48 combinaisons.
// window.AVATARS.svg(n) renvoie le SVG de l'avatar n ; window.AVATARS.total donne le nombre d'avatars.
(() => {
  "use strict";
  const COULEURS = [
    ["#ff8a7a", "#e8604f"], ["#ffc94d", "#e9a81c"], ["#7fd8a6", "#45b77d"], ["#8fb8ff", "#5b8ef0"],
    ["#b99cff", "#8f6bf0"], ["#ff9fcf", "#ec6fae"], ["#6fd6e0", "#33b3c2"], ["#ffb07a", "#f08a45"],
  ];
  const ENCRE = "#2b2440";
  const yeux = (dx = 0) => `<circle cx="${41 + dx}" cy="52" r="5" fill="${ENCRE}"/><circle cx="${59 + dx}" cy="52" r="5" fill="${ENCRE}"/>`
    + `<circle cx="${42.6 + dx}" cy="50.4" r="1.6" fill="#fff"/><circle cx="${60.6 + dx}" cy="50.4" r="1.6" fill="#fff"/>`;
  const joues = `<ellipse cx="32" cy="63" rx="6" ry="3.6" fill="#fff" opacity=".35"/><ellipse cx="68" cy="63" rx="6" ry="3.6" fill="#fff" opacity=".35"/>`;
  const VISAGES = [
    // sourire
    () => yeux() + joues + `<path d="M42 66 q8 8 16 0" stroke="${ENCRE}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`,
    // lunettes d'espion
    () => `<rect x="30" y="45" width="17" height="11" rx="5" fill="${ENCRE}"/><rect x="53" y="45" width="17" height="11" rx="5" fill="${ENCRE}"/>`
      + `<path d="M47 49 h6" stroke="${ENCRE}" stroke-width="3"/><path d="M33 48 l5 0" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`
      + `<path d="M44 68 q6 3 12 0" stroke="${ENCRE}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
    // moustache
    () => yeux() + joues + `<path d="M50 64 c-4 -5 -13 -4 -15 2 c5 -2 9 1 15 1 c6 0 10 -3 15 -1 c-2 -6 -11 -7 -15 -2z" fill="${ENCRE}"/>`,
    // clin d'œil
    () => `<circle cx="41" cy="52" r="5" fill="${ENCRE}"/><circle cx="42.6" cy="50.4" r="1.6" fill="#fff"/>`
      + `<path d="M54 53 q5 -5 10 0" stroke="${ENCRE}" stroke-width="3.4" fill="none" stroke-linecap="round"/>` + joues
      + `<path d="M43 65 q7 7 14 0 z" fill="${ENCRE}"/>`,
    // surpris
    () => yeux() + joues + `<ellipse cx="50" cy="68" rx="5" ry="6" fill="${ENCRE}"/>`,
    // masque de bandit
    () => `<path d="M24 46 q26 -8 52 0 v12 q-26 7 -52 0z" fill="${ENCRE}"/>` + `<circle cx="41" cy="52" r="4.2" fill="#fff"/><circle cx="59" cy="52" r="4.2" fill="#fff"/>`
      + `<circle cx="42" cy="52" r="2.3" fill="${ENCRE}"/><circle cx="60" cy="52" r="2.3" fill="${ENCRE}"/>`
      + `<path d="M44 68 q6 4 12 0" stroke="${ENCRE}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  ];
  const total = COULEURS.length * VISAGES.length;

  function svg(n) {
    n = ((Number(n) || 0) % total + total) % total;
    const [clair, fonce] = COULEURS[n % COULEURS.length];
    const visage = VISAGES[Math.floor(n / COULEURS.length)];
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`
      + `<ellipse cx="50" cy="92" rx="30" ry="5" fill="${ENCRE}" opacity=".08"/>`
      + `<path d="M50 12 c24 0 38 17 38 40 c0 24 -15 38 -38 38 c-23 0 -38 -14 -38 -38 c0 -23 14 -40 38 -40z" fill="${fonce}"/>`
      + `<path d="M50 12 c24 0 38 17 38 38 c0 21 -15 33 -38 33 c-23 0 -38 -12 -38 -33 c0 -21 14 -38 38 -38z" fill="${clair}"/>`
      + `<ellipse cx="36" cy="27" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-25 36 27)"/>`
      + visage() + `</svg>`;
  }

  window.AVATARS = { svg, total };
})();
