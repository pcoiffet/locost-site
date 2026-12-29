// Home page keypad. Purely cosmetic lock: the site is static and public,
// so the check happens in the browser. Asked once per browser session.
// Games panel: opened by the #jeux hash, so the back button closes it.
(() => {
  const racine = document.documentElement;
  const bouton = document.querySelector('.ouvre-jeux');
  if (!bouton) return;
  const maj = () => {
    const ouvert = location.hash === '#jeux';
    racine.classList.toggle('jeux-ouverts', ouvert);
    bouton.classList.toggle('actif', ouvert);
    bouton.setAttribute('aria-expanded', String(ouvert));
  };
  const fermer = () => {
    if (location.hash !== '#jeux') return;
    if (history.state && history.state.jeux) history.back();
    else history.replaceState(null, '', location.pathname);
    maj();
  };
  bouton.addEventListener('click', (e) => {
    e.preventDefault();
    if (location.hash === '#jeux') return fermer();
    history.pushState({ jeux: true }, '', '#jeux');
    maj();
  });
  document.querySelector('.panneau .fermer').addEventListener('click', (e) => {
    e.preventDefault();
    fermer();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
  window.addEventListener('popstate', maj);
  maj();
})();

(() => {
  const racine = document.documentElement;
  const ecran = document.querySelector('.code');
  if (!ecran || racine.classList.contains('ouvert')) return;

  // FNV-1a hash of the code, so it is not written in plain text
  const EMPREINTE = '5a5b53a2';
  const empreinte = (texte) => {
    let h = 0x811c9dc5;
    for (const c of texte) {
      h ^= c.charCodeAt(0);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };

  const LONGUEUR = 4;
  const points = ecran.querySelector('.points');
  const ronds = [...points.children];
  let saisie = '';
  let bloque = false;

  const afficher = () => ronds.forEach((r, i) => r.classList.toggle('plein', i < saisie.length));

  const ouvrir = () => {
    try { sessionStorage.setItem('locost-code', '1'); } catch (e) {}
    // show the hub underneath, then fade the keypad out
    racine.classList.add('deverrouille');
    ecran.classList.add('part');
    setTimeout(() => racine.classList.add('ouvert'), 350);
  };

  const refuser = () => {
    bloque = true;
    if (navigator.vibrate) navigator.vibrate(200);
    points.classList.add('faux');
    setTimeout(() => {
      points.classList.remove('faux');
      saisie = '';
      afficher();
      bloque = false;
    }, 600);
  };

  const taper = (chiffre) => {
    if (bloque || saisie.length >= LONGUEUR) return;
    saisie += chiffre;
    afficher();
    if (saisie.length === LONGUEUR) {
      bloque = true;
      setTimeout(() => {
        bloque = false;
        if (empreinte(saisie) === EMPREINTE) ouvrir();
        else refuser();
      }, 150);
    }
  };

  const effacer = () => {
    if (bloque) return;
    saisie = saisie.slice(0, -1);
    afficher();
  };

  ecran.querySelector('.pave').addEventListener('click', (e) => {
    const touche = e.target.closest('button');
    if (!touche) return;
    if (touche.classList.contains('effacer')) effacer();
    else taper(touche.dataset.chiffre);
  });

  // Physical keyboard on desktop
  document.addEventListener('keydown', (e) => {
    if (racine.classList.contains('ouvert')) return;
    let touche = null;
    if (/^[0-9]$/.test(e.key)) {
      taper(e.key);
      touche = ecran.querySelector(`[data-chiffre="${e.key}"]`);
    } else if (e.key === 'Backspace') {
      effacer();
      touche = ecran.querySelector('.effacer');
    }
    if (touche) {
      touche.classList.add('appui');
      setTimeout(() => touche.classList.remove('appui'), 120);
    }
  });
})();
