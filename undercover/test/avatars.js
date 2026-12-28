// Avatars de l'Undercover : petits bonshommes ronds façon autocollant, dessinés en SVG à partir d'un seul numéro.
// Le numéro code 4 choix : couleur (12), yeux (8), bouche (8), chapeau (8) = 6 144 combinaisons.
// window.AVATARS.svg(n) dessine, .decoder(n) / .coder({c, y, b, a}) passent du numéro aux choix et inversement.
(() => {
  "use strict";
  const ENCRE = "#2b2440";
  const COULEURS = [
    ["#ff8a7a", "#e8604f"], ["#ffc94d", "#e9a81c"], ["#7fd8a6", "#45b77d"], ["#8fb8ff", "#5b8ef0"],
    ["#b99cff", "#8f6bf0"], ["#ff9fcf", "#ec6fae"], ["#6fd6e0", "#33b3c2"], ["#ffb07a", "#f08a45"],
    ["#c8e86b", "#9cc43a"], ["#f2d2a9", "#d9ab74"], ["#cfc9dc", "#a69ebd"], ["#ff7b8f", "#e24d66"],
  ];
  const trait = (d, l = 3.2) => `<path d="${d}" stroke="${ENCRE}" stroke-width="${l}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rond = (x, y, r, f = ENCRE, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${extra}/>`;
  const reflet = (x, y) => rond(x + 1.6, y - 1.6, 1.6, "#fff");

  const YEUX = [
    { nom: "Ronds", d: () => rond(40, 55, 4.6) + rond(60, 55, 4.6) + reflet(40, 55) + reflet(60, 55) },
    { nom: "Globuleux", d: () => rond(39, 54, 8, "#fff", `stroke="${ENCRE}" stroke-width="2.6"`) + rond(61, 55, 7, "#fff", `stroke="${ENCRE}" stroke-width="2.6"`)
        + rond(36, 51, 3.4) + rond(64, 58, 3.4) },
    { nom: "Qui louchent", d: () => rond(40, 55, 7, "#fff", `stroke="${ENCRE}" stroke-width="2.6"`) + rond(60, 55, 7, "#fff", `stroke="${ENCRE}" stroke-width="2.6"`)
        + rond(44, 56, 3.4) + rond(56, 56, 3.4) },
    { nom: "Lunettes d'espion", d: () => `<rect x="28" y="48" width="18" height="12" rx="5" fill="${ENCRE}"/><rect x="54" y="48" width="18" height="12" rx="5" fill="${ENCRE}"/>`
        + trait("M46 52 h8", 2.6) + `<path d="M31 51 h6" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>` },
    { nom: "Clin d'œil", d: () => rond(40, 55, 4.6) + reflet(40, 55) + trait("M55 56 q5 -6 10 0") },
    { nom: "Aux anges", d: () => trait("M35 56 q5 -6 10 0") + trait("M55 56 q5 -6 10 0") },
    { nom: "Bandit", d: () => `<path d="M24 49 q26 -8 52 0 v11 q-26 7 -52 0z" fill="${ENCRE}"/>` + rond(40, 55, 4.2, "#fff") + rond(60, 55, 4.2, "#fff") + rond(41, 55, 2.2) + rond(61, 55, 2.2) },
    { nom: "Endormis", d: () => trait("M35 55 q5 4 10 0 M55 55 q5 4 10 0", 3.2) + trait("M36 50 l-3 -2 M64 50 l3 -2", 2.4) },
  ];

  const BOUCHES = [
    { nom: "Sourire", d: () => trait("M42 68 q8 7 16 0", 3.4) },
    { nom: "Banane", d: () => `<path d="M40 66 q10 14 20 0 z" fill="${ENCRE}" stroke="${ENCRE}" stroke-width="2" stroke-linejoin="round"/><path d="M45 71 q5 4 10 0" fill="#ff7b8f"/>` },
    { nom: "Langue tirée", d: () => trait("M41 67 q9 6 18 0", 3.4) + `<path d="M48 69 v6 a4 4 0 0 0 8 0 v-6" fill="#ff7b8f" stroke="${ENCRE}" stroke-width="2.4"/>` },
    { nom: "Oh !", d: () => `<ellipse cx="50" cy="70" rx="4.4" ry="5.6" fill="${ENCRE}"/>` },
    { nom: "Moustache", d: () => `<path d="M50 67 c-4 -5 -13 -4 -15 2 c5 -2 9 1 15 1 c6 0 10 -3 15 -1 c-2 -6 -11 -7 -15 -2z" fill="${ENCRE}"/>` },
    { nom: "Dents de lapin", d: () => trait("M41 67 h18", 3.2) + `<rect x="45.5" y="67" width="4.5" height="6" rx="1.2" fill="#fff" stroke="${ENCRE}" stroke-width="2"/><rect x="50" y="67" width="4.5" height="6" rx="1.2" fill="#fff" stroke="${ENCRE}" stroke-width="2"/>` },
    { nom: "Gêné", d: () => trait("M40 69 q3 -3 6 0 t6 0 t6 0 t4 0", 3) },
    { nom: "Bave", d: () => trait("M41 67 q9 7 18 0", 3.4) + `<path d="M56 70 q2.5 5 0 8 q-2.5 -3 0 -8z" fill="#8fd3ff" stroke="${ENCRE}" stroke-width="1.6"/>` },
  ];

  const CHAPEAUX = [
    { nom: "Rien", d: () => "" },
    { nom: "Casquette", d: () => `<path d="M26 34 q24 -24 48 0 z" fill="#ff6b5a" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/><path d="M70 33 q12 -1 16 4 q-8 2 -18 0z" fill="#e04e3e" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/>` + rond(50, 15, 2.6, "#fff", `stroke="${ENCRE}" stroke-width="2"`) },
    { nom: "Bonnet", d: () => `<path d="M24 36 q2 -24 26 -24 q24 0 26 24z" fill="#4fc3a1" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/><rect x="21" y="31" width="58" height="9" rx="4.5" fill="#2e9c7d" stroke="${ENCRE}" stroke-width="3"/>` + rond(50, 10, 5, "#fff", `stroke="${ENCRE}" stroke-width="2.6"`) },
    { nom: "Bandeau ninja", d: () => `<path d="M17 38 q33 -12 66 0 v7 q-33 -11 -66 0z" fill="#7c5cff" stroke="${ENCRE}" stroke-width="2.6" stroke-linejoin="round"/><rect x="44" y="33" width="12" height="7" rx="1.5" fill="#dcd6ea" stroke="${ENCRE}" stroke-width="2"/>`
        + `<path d="M82 41 q8 1 12 8 M82 43 q6 5 6 12" stroke="#7c5cff" stroke-width="4" stroke-linecap="round" fill="none"/>` },
    { nom: "Chapeau de paille", d: () => `<ellipse cx="50" cy="31" rx="38" ry="7" fill="#f6d77a" stroke="${ENCRE}" stroke-width="3"/><path d="M32 30 q2 -18 18 -18 q16 0 18 18z" fill="#f6d77a" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/><path d="M33 26 q17 5 34 0" stroke="#e24d66" stroke-width="4" fill="none"/>` },
    { nom: "Antennes", d: () => trait("M42 25 q-6 -10 -10 -16 M58 25 q6 -10 10 -16", 3) + rond(31, 9, 4.4, "#ffc53d", `stroke="${ENCRE}" stroke-width="2.6"`) + rond(69, 9, 4.4, "#ffc53d", `stroke="${ENCRE}" stroke-width="2.6"`) },
    { nom: "Casque de DJ", d: () => trait("M18 54 q0 -38 32 -38 q32 0 32 38", 4.5) + `<rect x="10" y="48" width="12" height="20" rx="5" fill="#ff6b5a" stroke="${ENCRE}" stroke-width="3"/><rect x="78" y="48" width="12" height="20" rx="5" fill="#ff6b5a" stroke="${ENCRE}" stroke-width="3"/>` },
    { nom: "Chapeau d'espion", d: () => `<ellipse cx="50" cy="31" rx="34" ry="6" fill="#3d3456" stroke="${ENCRE}" stroke-width="3"/><path d="M33 30 q-1 -20 17 -20 q18 0 17 20z" fill="#3d3456" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/><path d="M34 25 q16 4 32 0" stroke="#ffc53d" stroke-width="3.5" fill="none"/>` },
  ];

  const N = { c: COULEURS.length, y: YEUX.length, b: BOUCHES.length, a: CHAPEAUX.length };
  const total = N.c * N.y * N.b * N.a;
  const borne = n => ((Math.floor(Number(n)) || 0) % total + total) % total;
  const decoder = n => { n = borne(n); return { c: n % N.c, y: Math.floor(n / N.c) % N.y, b: Math.floor(n / (N.c * N.y)) % N.b, a: Math.floor(n / (N.c * N.y * N.b)) % N.a }; };
  const coder = p => borne(p.c + N.c * (p.y + N.y * (p.b + N.b * p.a)));

  // Royal crown, reserved for the room's best score (not a hat option).
  const COURONNE = `<g transform="rotate(-10 50 20)"><path d="M30 31 l3 -20 l9 10 l8 -15 l8 15 l9 -10 l3 20 z" fill="#ffc53d" stroke="${ENCRE}" stroke-width="3.2" stroke-linejoin="round"/>`
    + `<path d="M31 27 h38" stroke="#e0a100" stroke-width="3"/>` + rond(50, 24, 2.8, "#ff6b5a", `stroke="${ENCRE}" stroke-width="1.6"`)
    + rond(37, 25, 2, "#7c5cff") + rond(63, 25, 2, "#4fc3a1") + `</g>`
    + `<path d="M80 12 l2 4 l4 1 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -1z" fill="#ffc53d" stroke="${ENCRE}" stroke-width="1.4"/>`;
  const SUEUR = `<path d="M78 34 q5 8 0 12 q-5 -4 0 -12z" fill="#8fd3ff" stroke="${ENCRE}" stroke-width="2"/>`;
  const YEUX_KO = trait("M36 51 l8 8 M44 51 l-8 8") + trait("M56 51 l8 8 M64 51 l-8 8");
  const BOUCHE_KO = trait("M42 70 q4 -4 8 0 t8 0", 3);
  const BOUCHE_PEUR = `<path d="M43 71 q7 -7 14 0 q-7 3 -14 0z" fill="#3b2335" stroke="${ENCRE}" stroke-width="2.6" stroke-linejoin="round"/>`;

  // o: { ko, couronne, sueur } overrides the face for game reactions.
  function svg(n, o = {}) {
    const p = decoder(n);
    const [clair, fonce] = COULEURS[p.c];
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`
      + `<ellipse cx="50" cy="95" rx="26" ry="3.5" fill="${ENCRE}" opacity=".1"/>`
      + `<ellipse cx="38" cy="90" rx="8" ry="4.5" fill="${fonce}" stroke="${ENCRE}" stroke-width="3"/><ellipse cx="62" cy="90" rx="8" ry="4.5" fill="${fonce}" stroke="${ENCRE}" stroke-width="3"/>`
      + `<path d="M50 24 c22 0 36 15 36 35 c0 20 -14 30 -36 30 c-22 0 -36 -10 -36 -30 c0 -20 14 -35 36 -35z" fill="${clair}" stroke="${ENCRE}" stroke-width="3.2"/>`
      + `<path d="M22 70 c4 10 14 15 28 15 c14 0 24 -5 28 -15 c-6 8 -16 11 -28 11 c-12 0 -22 -3 -28 -11z" fill="${fonce}" opacity=".55"/>`
      + `<ellipse cx="34" cy="36" rx="7" ry="4" fill="#fff" opacity=".45" transform="rotate(-28 34 36)"/>`
      + `<ellipse cx="30" cy="65" rx="5" ry="3" fill="#ff6b8a" opacity=".28"/><ellipse cx="70" cy="65" rx="5" ry="3" fill="#ff6b8a" opacity=".28"/>`
      + (o.ko ? YEUX_KO : YEUX[p.y].d())
      + (o.ko ? BOUCHE_KO : o.sueur ? BOUCHE_PEUR : BOUCHES[p.b].d())
      + (o.couronne ? COURONNE : CHAPEAUX[p.a].d()) + (o.sueur && !o.ko ? SUEUR : "") + `</svg>`;
  }

  window.AVATARS = {
    svg, total, decoder, coder,
    hasard: () => Math.floor(Math.random() * total),
    parties: {
      c: COULEURS.map(x => x[0]),
      y: YEUX.map(x => x.nom),
      b: BOUCHES.map(x => x.nom),
      a: CHAPEAUX.map(x => x.nom),
    },
  };
})();
