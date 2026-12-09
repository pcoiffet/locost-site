// Régie du Stud: password check, upload with progress, edit and delete.
// The password is only checked server-side (ADMIN_MDP secret); it is kept in localStorage on this device.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const API = '/admin/api/prods';
  const etat = $('.stud-etat');
  const acces = $('.regie-acces');
  const depot = $('.regie-depot');
  const stock = $('.regie-stock');
  let mdp = localStorage.getItem('stud-mdp') || '';

  const dire = (txt, erreur = false) => { etat.textContent = txt; etat.classList.toggle('erreur', erreur); };

  async function api(method, corps) {
    const r = await fetch(API, {
      method,
      headers: { 'X-Stud-Mdp': mdp, ...(corps ? { 'Content-Type': 'application/json' } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.erreur || `erreur ${r.status}`), { status: r.status });
    return data;
  }

  // --- 1. Password ---
  async function ouvrir(message = 'régie ouverte.') {
    try {
      const data = await api('GET');
      localStorage.setItem('stud-mdp', mdp);
      acces.hidden = true;
      depot.hidden = stock.hidden = false;
      dire(message);
      afficher(data.prods || []);
    } catch (e) {
      if (e.status === 401) localStorage.removeItem('stud-mdp');
      dire(e.status === 401 ? 'mot de passe refusé.' : e.message, true);
      acces.hidden = false;
    }
  }
  acces.addEventListener('submit', (e) => {
    e.preventDefault();
    mdp = acces.mdp.value;
    ouvrir();
  });
  if (mdp) ouvrir();

  // --- 2. Upload ---
  const choixFichier = (input, defaut) => {
    const label = input.closest('.regie-fichier');
    const nom = label.querySelector('.regie-fichier-nom');
    input.addEventListener('change', () => {
      const f = input.files[0];
      nom.textContent = f ? `${f.name} · ${(f.size / 1048576).toFixed(1)} Mo` : defaut;
      label.classList.toggle('plein', Boolean(f));
    });
  };
  choixFichier(depot.fichier, 'choisir un mp3');
  choixFichier(depot.pochette, 'pochette (optionnel)');
  depot.date.value = new Date().toISOString().slice(0, 10);

  depot.fichier.addEventListener('change', () => {
    const f = depot.fichier.files[0];
    if (!f) return;
    // Title from the file name, BPM if the name contains one ("nuit blanche 140bpm")
    if (!depot.titre.value) depot.titre.value = f.name.replace(/\.mp3$/i, '').replace(/[_-]+/g, ' ').trim();
    const bpm = f.name.match(/(\d{2,3})\s*bpm/i);
    if (bpm && !depot.bpm.value) depot.bpm.value = bpm[1];
    // Duration read locally from the file metadata
    const a = new Audio();
    a.preload = 'metadata';
    a.src = URL.createObjectURL(f);
    a.addEventListener('loadedmetadata', () => {
      const s = Math.round(a.duration);
      if (isFinite(s)) depot.duree.value = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      URL.revokeObjectURL(a.src);
    }, { once: true });
  });

  depot.addEventListener('submit', (e) => {
    e.preventDefault();
    const bouton = $('button[type="submit"]', depot);
    const progres = $('.regie-progres', depot);
    const barre = $('i', progres);
    bouton.disabled = true;
    progres.hidden = false;
    dire('transmission de la bande…');

    // XHR rather than fetch: it reports upload progress
    const xhr = new XMLHttpRequest();
    xhr.open('POST', API);
    xhr.setRequestHeader('X-Stud-Mdp', mdp);
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) barre.style.width = `${(ev.loaded / ev.total) * 100}%`; };
    xhr.onload = () => {
      bouton.disabled = false;
      progres.hidden = true;
      barre.style.width = '0';
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status !== 200) return dire(data.erreur || `erreur ${xhr.status}`, true);
      depot.reset();
      depot.date.value = new Date().toISOString().slice(0, 10);
      depot.querySelectorAll('.regie-fichier').forEach((l) => l.classList.remove('plein'));
      depot.querySelectorAll('.regie-fichier-nom')[0].textContent = 'choisir un mp3';
      depot.querySelectorAll('.regie-fichier-nom')[1].textContent = 'pochette (optionnel)';
      ouvrir(`« ${data.prod.titre} » est en ligne.`);
    };
    xhr.onerror = () => { bouton.disabled = false; progres.hidden = true; dire('connexion perdue pendant l\'envoi.', true); };
    xhr.send(new FormData(depot));
  });

  // --- 3. Existing prods ---
  function afficher(prods) {
    const liste = $('.regie-liste');
    liste.textContent = '';
    prods.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (!prods.length) liste.innerHTML = '<li><p class="stud-etat">rien en rayon.</p></li>';
    prods.forEach((p) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <details>
          <summary><span></span><span></span></summary>
          <form class="regie-edit">
            <label>Titre <input name="titre" type="text" maxlength="120" required /></label>
            <div class="regie-ligne">
              <label>BPM <input name="bpm" type="number" min="40" max="300" inputmode="numeric" /></label>
              <label>Tonalité <input name="cle" type="text" maxlength="12" /></label>
              <label>Date <input name="date" type="date" /></label>
            </div>
            <label>Note <input name="note" type="text" maxlength="200" /></label>
            <div class="regie-actions">
              <button type="submit">Enregistrer</button>
              <button type="button" class="suppr">Supprimer</button>
            </div>
          </form>
        </details>`;
      const [titre, meta] = li.querySelectorAll('summary span');
      titre.textContent = p.titre;
      meta.textContent = [p.bpm && `${p.bpm} BPM`, p.date].filter(Boolean).join(' · ');
      const f = $('form', li);
      f.titre.value = p.titre || '';
      f.bpm.value = p.bpm || '';
      f.cle.value = p.cle || '';
      f.date.value = p.date || '';
      f.note.value = p.note || '';

      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api('PATCH', { fichier: p.fichier, titre: f.titre.value, bpm: f.bpm.value, cle: f.cle.value, date: f.date.value, note: f.note.value });
          ouvrir(`« ${f.titre.value} » mise à jour.`);
        } catch (err) { dire(err.message, true); }
      });

      // Delete needs two clicks (no browser dialog)
      const suppr = $('.suppr', li);
      suppr.addEventListener('click', async () => {
        if (!suppr.classList.contains('arme')) {
          suppr.classList.add('arme');
          suppr.textContent = 'Confirmer';
          setTimeout(() => { suppr.classList.remove('arme'); suppr.textContent = 'Supprimer'; }, 3000);
          return;
        }
        try {
          await api('DELETE', { fichier: p.fichier });
          ouvrir(`« ${p.titre} » supprimée.`);
        } catch (err) { dire(err.message, true); }
      });
      liste.append(li);
    });
  }
})();
