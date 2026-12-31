// Le Stud: very dark animated background while a prod is playing.
// Layers: blurred cover (or a slow aurora when there is no cover) + one thin wave.
(() => {
  const audio = document.querySelector('.stud-audio');
  const zone = document.querySelector('.ambiance');
  const pochette = zone.querySelector('.ambiance-pochette');
  const toile = zone.querySelector('canvas');
  const ctx = toile.getContext('2d');
  const logoNuit = document.querySelector('.tete-logo source');
  const mediaLogo = logoNuit.media;
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const couleurs = document.querySelectorAll('meta[name="theme-color"]');
  const couleursJour = [...couleurs].map((m) => m.content);

  let bpm = 100;
  let image = 0;
  let sortie = 0;
  let avant = 0;
  let niveau = 0; // smoothed loudness, 0..1

  // --- Live signal ---
  // captureStream() only listens: playback itself is untouched. Routing the <audio> element
  // through Web Audio instead would cut the sound on iPhone when the screen locks.
  // Browsers without it (Safari, Firefox) get a wave that follows the BPM.
  let contexte, analyseur, source, donnees;
  function brancher() {
    if (!audio.captureStream || !window.AudioContext) return;
    try {
      if (!contexte) {
        contexte = new AudioContext();
        analyseur = contexte.createAnalyser();
        analyseur.fftSize = 1024;
        donnees = new Uint8Array(analyseur.fftSize);
      }
      contexte.resume();
      if (source) source.disconnect();
      source = null;
      const flux = audio.captureStream();
      if (!flux.getAudioTracks().length) return;
      source = contexte.createMediaStreamSource(flux);
      source.connect(analyseur);
    } catch (e) { source = null; }
  }

  function mesurer(t) {
    let cible;
    if (source) {
      analyseur.getByteTimeDomainData(donnees);
      let somme = 0;
      for (const d of donnees) somme += ((d - 128) / 128) ** 2;
      cible = Math.min(1, Math.sqrt(somme / donnees.length) * 2.5);
    } else {
      const temps = (audio.currentTime * bpm / 60) % 1;
      cible = 0.25 + 0.45 * Math.exp(-4 * temps);
    }
    niveau += (cible - niveau) * (cible > niveau ? 0.3 : 0.06);
  }

  // --- Drawing ---
  function dimensionner() {
    const r = Math.min(2, devicePixelRatio || 1);
    toile.width = innerWidth * r;
    toile.height = innerHeight * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  function dessiner(t) {
    const l = innerWidth;
    const h = innerHeight;
    const s = t / 1000;
    const ampli = h * (0.015 + 0.09 * niveau);
    ctx.clearRect(0, 0, l, h);
    ctx.beginPath();
    for (let x = 0; x <= l; x += 4) {
      const u = x / l;
      const bords = Math.sin(Math.PI * u); // flat at both ends
      const y = h * 0.62 + ampli * bords * (0.6 * Math.sin(u * 9 + s * 0.8) + 0.4 * Math.sin(u * 17 - s * 1.3));
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = `rgba(46, 158, 102, ${0.22 + 0.25 * niveau})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  function boucle(t) {
    image = requestAnimationFrame(boucle);
    if (t - avant < 32) return; // about 30 fps is enough for something this slow
    avant = t;
    mesurer(t);
    dessiner(t);
  }
  function demarrer() {
    cancelAnimationFrame(image);
    dimensionner();
    if (calme.matches) dessiner(0);
    else image = requestAnimationFrame(boucle);
  }

  // --- Night mode on play, back to the device theme on pause ---
  function nuit(oui) {
    document.documentElement.classList.toggle('nuit', oui);
    logoNuit.media = oui ? 'all' : mediaLogo;
    couleurs.forEach((m, i) => { m.content = oui ? '#0a0a0a' : couleursJour[i]; });
  }
  audio.addEventListener('playing', () => {
    clearTimeout(sortie);
    nuit(true);
    brancher();
    demarrer();
  });
  audio.addEventListener('pause', () => {
    // short delay: no flash between two prods
    clearTimeout(sortie);
    sortie = setTimeout(() => { nuit(false); cancelAnimationFrame(image); }, 700);
  });
  audio.addEventListener('error', () => { nuit(false); cancelAnimationFrame(image); });
  addEventListener('resize', () => {
    if (!document.documentElement.classList.contains('nuit')) return;
    dimensionner();
    if (calme.matches) dessiner(0);
  });

  document.addEventListener('stud:prod', (e) => {
    const p = e.detail;
    bpm = Number(p.bpm) || 100;
    zone.classList.toggle('sans-pochette', !p.pochette);
    pochette.style.backgroundImage = p.pochette ? `url("/${p.pochette.replace(/^\//, '')}")` : '';
  });
})();
