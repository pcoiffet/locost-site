// Le Stud: reads tracks.json, renders the list and drives a single <audio> element.
// Listen-only: no download link, no context menu on the player, no preload.
(() => {
  const $ = (s) => document.querySelector(s);
  const audio = $('.stud-audio');
  const liste = $('.stud-liste');
  const etat = $('.stud-etat');
  const lecteur = $('.lecteur');
  const barre = $('.lecteur-barre');
  const btnLire = $('.l-lire');
  let prods = [];
  let courant = -1;
  let glisse = false; // true while the user drags the seek bar

  // --- Small helpers ---
  const fmt = (s) => {
    if (!isFinite(s)) return '–:––';
    s = Math.floor(s);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const dateCourte = (iso) => {
    const d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  };
  const estNeuve = (iso) => (Date.now() - new Date(iso + 'T12:00:00')) / 864e5 < 14;
  const idDe = (p) => p.fichier.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
  const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };

  // --- Load the manifest ---
  fetch('/tracks.json', { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => {
      prods = (data.prods || []).filter((p) => p.fichier && p.titre);
      prods.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      afficher();
    })
    .catch(() => {
      etat.textContent = 'Impossible de charger les prods. Réessaie dans un instant.';
      etat.classList.add('erreur');
    });

  function afficher() {
    $('.stud-compte').textContent = `${prods.length} prod${prods.length > 1 ? 's' : ''}`;
    etat.textContent = prods.length ? '' : 'Aucune prod pour le moment.';
    prods.forEach((p, i) => {
      const li = el('li');
      const b = el('button', 'prod');
      b.type = 'button';
      b.id = idDe(p);

      const vignette = el('span', 'prod-vignette');
      if (p.pochette) vignette.style.backgroundImage = `url("/${p.pochette.replace(/^\//, '')}")`;
      else vignette.append(el('span', 'prod-num', String(prods.length - i)));
      const vu = el('span', 'vu');
      vu.append(el('i'), el('i'), el('i'));
      vignette.append(vu);

      const texte = el('span', 'prod-texte');
      texte.append(el('span', 'prod-titre', p.titre));
      const meta = el('span', 'prod-meta', [p.bpm && `${p.bpm} BPM`, p.cle, p.date && dateCourte(p.date)].filter(Boolean).join(' · '));
      if (p.date && estNeuve(p.date)) meta.append(el('span', 'prod-neuf', 'nouveau'));
      texte.append(meta);
      if (p.note) texte.append(el('span', 'prod-note', p.note));

      b.append(vignette, texte, el('span', 'prod-duree', p.duree || ''));
      b.addEventListener('click', () => (i === courant ? basculer() : charger(i, true)));
      li.append(b);
      liste.append(li);
    });

    // Shared link to a given prod: locost-stud.pages.dev/#file-name
    const cible = prods.findIndex((p) => '#' + idDe(p) === location.hash);
    if (cible >= 0) {
      charger(cible, false);
      document.getElementById(idDe(prods[cible])).scrollIntoView({ block: 'center' });
    }
  }

  // --- Playback ---
  function charger(i, lire) {
    if (i < 0 || i >= prods.length) return;
    courant = i;
    const p = prods[i];
    audio.src = '/' + p.fichier.replace(/^\//, '');
    document.querySelectorAll('.prod.active').forEach((x) => x.classList.remove('active'));
    document.getElementById(idDe(p)).classList.add('active');
    $('.lecteur-titre').textContent = p.titre;
    $('.t-cours').textContent = '0:00';
    $('.t-total').textContent = p.duree || '–:––';
    majBarre(0);
    lecteur.hidden = false;
        history.replaceState(null, '', '#' + idDe(p));
    majMediaSession(p);
    document.dispatchEvent(new CustomEvent('stud:prod', { detail: p })); // background, see fond.js
    if (lire) audio.play().catch(() => {});
  }
  function basculer() {
    if (courant < 0) return charger(0, true);
    audio.paused ? audio.play().catch(() => {}) : audio.pause();
  }
  const suivante = () => courant < prods.length - 1 && charger(courant + 1, true);
  const precedente = () => (audio.currentTime > 3 ? (audio.currentTime = 0) : charger(Math.max(0, courant - 1), true));

  function majBarre(ratio) {
    barre.value = Math.round(ratio * 1000);
    barre.style.setProperty('--p', `${ratio * 100}%`);
  }

  audio.addEventListener('play', () => { document.body.classList.add('lecture'); btnLire.setAttribute('aria-label', 'Pause'); });
  audio.addEventListener('pause', () => { document.body.classList.remove('lecture'); btnLire.setAttribute('aria-label', 'Lecture'); });
  audio.addEventListener('loadedmetadata', () => { $('.t-total').textContent = fmt(audio.duration); });
  audio.addEventListener('timeupdate', () => {
    if (glisse || !audio.duration) return;
    $('.t-cours').textContent = fmt(audio.currentTime);
    majBarre(audio.currentTime / audio.duration);
  });
  audio.addEventListener('ended', suivante);
  audio.addEventListener('error', () => {
    if (courant >= 0) { etat.textContent = `Lecture impossible pour « ${prods[courant].titre} ».`; etat.classList.add('erreur'); }
  });

  barre.addEventListener('input', () => {
    glisse = true;
    const r = barre.value / 1000;
    barre.style.setProperty('--p', `${r * 100}%`);
    if (audio.duration) $('.t-cours').textContent = fmt(r * audio.duration);
  });
  barre.addEventListener('change', () => {
    if (audio.duration) audio.currentTime = (barre.value / 1000) * audio.duration;
    glisse = false;
  });

  btnLire.addEventListener('click', basculer);
  $('.l-suiv').addEventListener('click', suivante);
  $('.l-prec').addEventListener('click', precedente);

  // --- Volume (remembered on this device). iOS ignores audio.volume, so the control stays hidden there. ---
  const btnVol = $('.l-vol');
  const zoneVol = $('.lecteur-volume');
  const barreVol = $('.volume-barre');
  const volumeReglable = (() => {
    const test = new Audio();
    test.volume = 0.5;
    return test.volume === 0.5;
  })();
  function majVolume(v) {
    audio.volume = v;
    barreVol.value = Math.round(v * 100);
    barreVol.style.setProperty('--p', `${v * 100}%`);
    $('.volume-val').textContent = `${Math.round(v * 100)} %`;
    btnVol.classList.toggle('coupe', v === 0);
    try { localStorage.setItem('stud-volume', String(v)); } catch (e) {}
  }
  if (volumeReglable) {
    btnVol.hidden = false;
    let v = 1;
    try { v = parseFloat(localStorage.getItem('stud-volume') ?? '1'); } catch (e) {}
    // a muted volume is not restored, otherwise the next visit looks broken
    majVolume(v > 0 ? Math.min(1, v) : 1);
    btnVol.addEventListener('click', () => {
      zoneVol.hidden = !zoneVol.hidden;
      btnVol.setAttribute('aria-expanded', String(!zoneVol.hidden));
    });
    barreVol.addEventListener('input', () => majVolume(barreVol.value / 100));
  }

  // Space bar = play/pause on desktop (but not while a button has focus)
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !/^(BUTTON|INPUT)$/.test(document.activeElement.tagName)) { e.preventDefault(); basculer(); }
  });

  // Listen-only: no "save audio as" menu
  [audio, lecteur, liste].forEach((x) => x.addEventListener('contextmenu', (e) => e.preventDefault()));

  // Lock screen / headphone controls on mobile
  function majMediaSession(p) {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: p.titre,
      artist: 'Le Stud',
      album: 'Locost',
      artwork: p.pochette ? [{ src: '/' + p.pochette.replace(/^\//, ''), sizes: '512x512' }] : [],
    });
  }
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('nexttrack', suivante);
    navigator.mediaSession.setActionHandler('previoustrack', precedente);
  }
})();
