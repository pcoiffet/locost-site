// Politiks v3: ask a question, read what each candidate actually wrote.
//
// Data comes from the offline pipeline (repo politiks-comparateur):
//   data/index.json              candidates, themes, question library
//   data/answers/<question>.json quotes for one question, chosen offline
//   data/candidates/<id>.json    the same quotes seen from one candidate
//   data/passages/<id>.json      every passage of a candidate (free search)
//   data/static/vocab.json       word list of the static word vectors
//   data/static/vectors.bin      int8 word vectors (free search by meaning)
//   photos/<id>.jpg, photos/credits.json   portraits from Wikimedia Commons
//
// Design rule: the essential first (one sentence per candidate), the
// detail on demand (whole passage, source, other quotes, candidate page).
// All external text is set with textContent, never innerHTML.
(function () {
  'use strict';

  var DATA = '/politiks/data/';
  var PHOTOS = '/politiks/photos/';
  var KEEP = 3;
  var POPULAIRES = ['retraite-age', 'smic', 'immigration-chiffres', 'nucleaire', 'deficit', 'ia-regulation', 'ecole', 'union-europeenne'];

  var S = {
    index: null,
    questions: [],
    byId: {},
    candidates: [],
    candidateById: {},
    themeById: {},
    answers: {},
    byCandidate: {},
    credits: {},
    free: null,
    filtre: null
  };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    q: $('q'), form: $('recherche'), suggestions: $('suggestions'), hero: $('hero'),
    accueil: $('accueil'), vue: $('vue'), populaires: $('populaires'), trombi: $('trombi'),
    themes: $('themes'), maj: $('maj'), toast: $('toast')
  };

  // Theme colours and line icons (24x24, stroke only).
  var THEMES = {
    ecologie: ['#e3f1e2', '#2e6a39', 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14Z M5 19l7-7'],
    social: ['#fcebd0', '#93560f', 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M2 20c0-3 3-5 6-5s6 2 6 5 M14.5 15.3c.5-.2 1-.3 1.5-.3 3 0 6 2 6 5'],
    economie: ['#e2ebf7', '#2b5186', 'M17 6.5A7 7 0 1 0 17 17.5 M4 10h9 M4 14h9'],
    europe: ['#e7e5f7', '#48419c', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 7.5l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4Z'],
    education: ['#fce3da', '#a3401d', 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4Z M20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6Z'],
    numerique: ['#eee2f5', '#683a90', 'M7 7h10v10H7Z M10 3v4 M14 3v4 M10 17v4 M14 17v4 M3 10h4 M3 14h4 M17 10h4 M17 14h4'],
    securite: ['#e5e9ee', '#3b4a5a', 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z'],
    immigration: ['#ddf0ee', '#206c66', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18'],
    sante: ['#fbe2e9', '#a13857', 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z'],
    institutions: ['#efe7da', '#685233', 'M3 9l9-5 9 5Z M5 9v9 M10 9v9 M14 9v9 M19 9v9 M3 20h18']
  };
  var SVG = 'http://www.w3.org/2000/svg';
  function icon(path, cls) {
    var s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', cls || 'ico');
    path.split(' M').forEach(function (d, i) {
      var p = document.createElementNS(SVG, 'path');
      p.setAttribute('d', (i ? 'M' : '') + d);
      s.appendChild(p);
    });
    return s;
  }
  var CHEVRON = 'M6 9l6 6 6-6';
  var PARTAGE = 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7 M12 3v12 M7 8l5-5 5 5';
  function themeStyle(n, id) {
    var t = THEMES[id];
    if (t) { n.style.setProperty('--t-bg', t[0]); n.style.setProperty('--t-ink', t[1]); }
    return n;
  }

  // ---------- Text tools: must match search.py ----------
  var STOPWORDS = new Set((
    'au aux avec ce ces cette dans de des du elle en et eux il ils je la le les ' +
    'leur leurs lui ma mais me mes moi mon ne nos notre nous on ou par pas pour ' +
    'qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous ' +
    'est sont etre ete ont avoir fait faire plus moins tout tous toute toutes ' +
    'comme ainsi dont cela afin entre sans sous vers chez aussi tres quel quelle ' +
    'quels quelles faut il y a'
  ).split(' '));
  var SHORT_KEYWORDS = new Set(['ia', 'ue']);
  // Words of a question that say "what do they think", not the topic.
  var QUESTION_WORDS = new Set(('que quoi comment faut faudrait doit doivent propose proposent ' +
    'proposition propositions candidat candidats pensent pense position avis veut veulent ' +
    'chaque quel quelle faire mesure mesures sujet programme programmes ' +
    'suis va vont pourra pourrai peut est-ce leurs propositions quoi').split(' ').map(fold));

  function fold(text) {
    return text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  }
  function stem(w) {
    return w.length > 4 && (w.slice(-1) === 's' || w.slice(-1) === 'x') ? w.slice(0, -1) : w;
  }
  function tokenize(text) {
    var words = fold(text).match(/[a-z0-9]+/g) || [], out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (STOPWORDS.has(w) || (w.length < 3 && !SHORT_KEYWORDS.has(w))) continue;
      out.push(stem(w));
    }
    return out;
  }
  function topicTokens(text) {
    return tokenize(text).filter(function (t) { return !QUESTION_WORDS.has(t); });
  }

  // ---------- Typo tolerance ----------
  // A word unknown to the texts and to the questions is replaced by the
  // closest known word ("imigration" -> "immigration"): one edit for
  // short words, two from 8 letters on.
  var KNOWN = null;
  function known() {
    if (KNOWN) return KNOWN;
    KNOWN = new Set();
    questionIndex();
    S.questions.forEach(function (q) { q.bag.forEach(function (t) { KNOWN.add(t); }); });
    return KNOWN;
  }
  function addKnown(tokens) { var k = known(); tokens.forEach(function (t) { k.add(t); }); }
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [];
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      cur = [i];
      var rowMin = i;
      for (var j2 = 1; j2 <= b.length; j2++) {
        cur[j2] = Math.min(prev[j2] + 1, cur[j2 - 1] + 1, prev[j2 - 1] + (a[i - 1] === b[j2 - 1] ? 0 : 1));
        if (cur[j2] < rowMin) rowMin = cur[j2];
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function correct(tokens) {
    var k = known(), fixes = [];
    var out = tokens.map(function (t) {
      if (k.has(t) || t.length < 5 || /\d/.test(t)) return t;
      var max = t.length >= 8 ? 2 : 1, best = null, bestD = max + 1;
      k.forEach(function (w) {
        if (w[0] !== t[0] && w[1] !== t[1]) return;
        var d = distance(t, w, max);
        if (d < bestD || (d === bestD && best && w.length > best.length)) { bestD = d; best = w; }
      });
      if (best && bestD <= max) { fixes.push(best); return best; }
      return t;
    });
    return { tokens: out, fixes: fixes };
  }

  // ---------- Small DOM helpers ----------
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    // French typography: no lone "?", "!" or ":" at the start of a line.
    if (text != null) n.textContent = String(text).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
    return n;
  }
  function button(cls, text, onClick) {
    var b = node('button', cls, text);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }
  function link(cls, text, hash) {
    var a = node('a', cls, text);
    a.href = '#' + hash;
    return a;
  }
  function getJSON(path) {
    return fetch(DATA + path).then(function (r) {
      if (!r.ok) throw new Error(path + ' : ' + r.status);
      return r.json();
    });
  }
  function formatDate(iso) {
    var p = (iso || '').split('-');
    var mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    return p.length === 3 ? (+p[2]) + ' ' + mois[+p[1] - 1] + ' ' + p[0] : iso;
  }
  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('visible');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.toast.classList.remove('visible'); }, 2200);
  }
  function surname(name) {
    var m = name.match(/ (de |Le |Dupont-)?([^ ]+)$/);
    return m ? (m[1] && m[1] !== 'de ' ? m[1] : '') + m[2] : name;
  }
  function photo(c, size) {
    var img = node('img', 'photo' + (size ? ' photo-' + size : ''));
    img.src = PHOTOS + c.id + '.jpg';
    img.alt = size === 'xs' ? c.name : '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = img.height = { xs: 28, s: 44, l: 112 }[size] || 72;
    return img;
  }
  function partial(c) {
    if (!c.documents.length) return 'aucun texte publié';
    if (c.documents.every(function (d) { return d.kind === 'discours'; })) return 'discours';
    if (c.documents.every(function (d) { return d.kind !== 'programme'; })) return 'textes partiels';
    return null;
  }
  function scrollTop() { window.scrollTo(0, 0); }

  // ---------- Question matching (suggestions while typing) ----------
  var QIDF = null;
  function questionIndex() {
    if (QIDF) return QIDF;
    var df = new Map();
    S.questions.forEach(function (q) {
      q.bag = new Set(topicTokens([q.text, q.search].concat(q.aliases).join(' ')));
      q.bag.forEach(function (t) { df.set(t, (df.get(t) || 0) + 1); });
    });
    QIDF = function (t) { return Math.log(1 + S.questions.length / (1 + (df.get(t) || 0))); };
    return QIDF;
  }
  // Lexical match, with prefixes so "retrai" already finds "retraite".
  function matchQuestions(text, n) {
    var idf = questionIndex();
    var terms = correct(topicTokens(text)).tokens;
    if (!terms.length) return [];
    var inQuestions = known();
    var scored = S.questions.map(function (q) {
      var s = 0;
      terms.forEach(function (t) {
        if (q.bag.has(t)) { s += idf(t); return; }
        if (t.length >= 4) {
          for (var w of q.bag) { if ((w.indexOf(t) === 0 || t.indexOf(w) === 0) && Math.abs(w.length - t.length) <= 3) { s += 0.7 * idf(w); break; } }
        }
      });
      // Words no question uses ("mal", "payés") count half: they should
      // not hide a clear match on the topic word.
      var max = terms.reduce(function (a, t) { return a + idf(t) * (inQuestions.has(t) ? 1 : 0.5); }, 0);
      return { q: q, score: s / (max || 1), raw: s };
    }).filter(function (x) { return x.raw > 0; });
    scored.sort(function (a, b) { return b.score - a.score || b.raw - a.raw; });
    return scored.slice(0, n);
  }
  function renderSuggestions() {
    var text = el.q.value.trim();
    el.suggestions.textContent = '';
    if (text.length < 3) { hideSuggestions(); return; }
    var found = matchQuestions(text, 5);
    if (!found.length) { hideSuggestions(); return; }
    found.forEach(function (x) {
      var a = link('suggestion', null, 'question=' + x.q.id);
      a.setAttribute('role', 'option');
      a.appendChild(node('span', null, x.q.text));
      a.appendChild(node('small', null, x.q.theme.label));
      el.suggestions.appendChild(a);
    });
    el.suggestions.classList.add('visible');
  }
  function hideSuggestions() { el.suggestions.classList.remove('visible'); }
  // ---------- Free search ----------
  function loadFree() {
    if (S.free) return S.free;
    var ids = S.candidates.map(function (c) { return c.id; });
    var passages = Promise.all(ids.map(function (id) { return getJSON('passages/' + id + '.json'); }));
    var vectors = S.index.static_vectors
      ? Promise.all([getJSON('static/vocab.json'), fetch(DATA + 'static/vectors.bin').then(function (r) { return r.arrayBuffer(); })])
      : Promise.resolve(null);
    S.free = Promise.all([passages, vectors]).then(function (res) {
      var engine = { byCandidate: {}, words: null };
      if (res[1]) {
        var vocab = res[1][0], buf = new Int8Array(res[1][1]);
        var index = new Map(), dims = vocab.dims, n = vocab.tokens.length;
        vocab.tokens.forEach(function (t, i) { index.set(t, i); });
        // Unit-length copy for the neighbour search (query expansion).
        var unit = new Float32Array(n * dims);
        for (var i = 0; i < n; i++) {
          var off = i * dims, norm = 0;
          for (var d = 0; d < dims; d++) norm += buf[off + d] * buf[off + d];
          norm = Math.sqrt(norm) || 1;
          for (var e = 0; e < dims; e++) unit[off + e] = buf[off + e] / norm;
        }
        engine.words = { index: index, data: buf, dims: dims, unit: unit, tokens: vocab.tokens };
      }
      var all = [].concat.apply([], res[0]);
      if (res[1]) addKnown(res[1][0].tokens);
      engine.idf = idfOf(all);
      ids.forEach(function (id, i) { engine.byCandidate[id] = buildIndex(res[0][i], engine); });
      return engine;
    });
    S.free.catch(function () { S.free = null; });
    return S.free;
  }

  function idfOf(passages) {
    var df = new Map();
    passages.forEach(function (p) { new Set(tokenize(p.text)).forEach(function (t) { df.set(t, (df.get(t) || 0) + 1); }); });
    var n = passages.length;
    return function (t) { return Math.log(1 + n / (1 + (df.get(t) || 0))); };
  }

  // Static vector of a text: idf-weighted mean of its word vectors.
  function vectorOf(tokens, engine) {
    var w = engine.words;
    if (!w) return null;
    var v = new Float32Array(w.dims), any = false;
    tokens.forEach(function (t) {
      var i = w.index.get(t);
      if (i === undefined) return;
      var weight = engine.idf(t), off = i * w.dims;
      for (var d = 0; d < w.dims; d++) v[d] += weight * w.data[off + d];
      any = true;
    });
    if (!any) return null;
    var norm = 0;
    for (var d = 0; d < w.dims; d++) norm += v[d] * v[d];
    norm = Math.sqrt(norm);
    for (var e = 0; e < w.dims; e++) v[e] /= norm;
    return v;
  }
  function cosine(a, b) {
    if (!a || !b) return 0;
    var s = 0;
    for (var i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function buildIndex(passages, engine) {
    var counts = passages.map(function (p) {
      var c = new Map();
      tokenize(p.text).forEach(function (t) { c.set(t, (c.get(t) || 0) + 1); });
      return c;
    });
    var lengths = counts.map(function (c) { var n = 0; c.forEach(function (v) { n += v; }); return n; });
    var avg = lengths.reduce(function (a, b) { return a + b; }, 0) / (lengths.length || 1);
    var df = new Map();
    counts.forEach(function (c) { c.forEach(function (_, t) { df.set(t, (df.get(t) || 0) + 1); }); });
    var vectors = passages.map(function (p) { return vectorOf(tokenize(p.text), engine); });
    return { passages: passages, counts: counts, lengths: lengths, avg: avg, df: df, vectors: vectors };
  }

  // Query words plus their nearest words, weighted by similarity²:
  // "essence" also searches "carburant". Mirrors eval_free.py.
  var EXPAND_K = 5, EXPAND_MIN = 0.6;
  function expand(terms, engine) {
    var weights = new Map();
    terms.forEach(function (t) { weights.set(t, 1); });
    var w = engine.words;
    if (!w) return weights;
    terms.forEach(function (t) {
      var i = w.index.get(t);
      if (i === undefined) return;
      var n = w.tokens.length, dims = w.dims, qo = i * dims, best = [];
      for (var j = 0; j < n; j++) {
        if (j === i) continue;
        var s = 0, o = j * dims;
        for (var d = 0; d < dims; d++) s += w.unit[qo + d] * w.unit[o + d];
        if (s < EXPAND_MIN) continue;
        best.push([s, j]);
      }
      // Near-spellings ("toit", "tort" for "toi") are noise, not synonyms.
      best = best.filter(function (x) {
        var tok = w.tokens[x[1]];
        return tok.length >= 5 && distance(tok, t, 2) > 2;
      });
      best.sort(function (a, b) { return b[0] - a[0]; });
      best.slice(0, EXPAND_K).forEach(function (x) {
        var tok = w.tokens[x[1]];
        if (!weights.has(tok)) weights.set(tok, x[0] * x[0]);
      });
    });
    return weights;
  }

  // BM25 (same as search.py) on the expanded query, squashed to 0..1,
  // blended with the meaning score. Weights chosen with eval_free.py.
  var BLEND = 0.7, BM25_HALF = 6, MIN_FREE = 0.33;
  // exact: every word must be in the passage ("mots exacts").
  function freeSearch(ix, terms, engine, weights, exact) {
    var qv = vectorOf(terms, engine), n = ix.passages.length, out = [];
    for (var i = 0; i < n; i++) {
      if (exact && !terms.every(function (t) { return ix.counts[i].has(t); })) continue;
      var bm = 0;
      weights.forEach(function (wt, term) {
        var tf = ix.counts[i].get(term) || 0;
        if (!tf) return;
        var d = ix.df.get(term) || 0;
        var idf = Math.log(1 + (n - d + 0.5) / (d + 0.5));
        var norm = 1 - 0.75 + 0.75 * ix.lengths[i] / ix.avg;
        bm += wt * idf * tf * 2.5 / (tf + 1.5 * norm);
      });
      if (!bm) continue; // no word of the query (or its neighbours): not shown
      var lexical = bm / (bm + BM25_HALF);
      var score = qv ? (1 - BLEND) * cosine(qv, ix.vectors[i]) + BLEND * lexical : lexical;
      if (score >= (qv ? MIN_FREE : 0.25)) out.push({ p: ix.passages[i], score: score });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, KEEP).map(function (x) {
      return Object.assign({ free: true, score: x.score, key: keySentence(x.p.text, terms, qv, engine) }, x.p);
    });
  }

  function keySentence(text, terms, qv, engine) {
    var parts = text.split(/(?<=[.!?…»;])\s+(?=[A-ZÀ-Ý«\d–-])|\n+|(?<=[a-zà-ÿ0-9)%»])\s+(?=[A-ZÀ-Ý][a-zà-ÿ]+(?:er|ir|re)\b)/).filter(function (s) { return s.trim().length > 20; });
    if (parts.length <= 1) return '';
    var termSet = new Set(terms), best = null, bestScore = -1;
    parts.forEach(function (s) {
      var toks = tokenize(s);
      var hit = toks.filter(function (t) { return termSet.has(t); }).length / (terms.length || 1);
      var score = 0.5 * hit + 0.5 * cosine(qv, vectorOf(toks, engine));
      if (score > bestScore) { bestScore = score; best = s.trim(); }
    });
    return best;
  }

  // ---------- Views ----------
  // Home = big search + candidates + themes. Any other view keeps a
  // compact search bar on top, so a new question is always one tap away.
  function show(home) {
    el.hero.classList.toggle('compact', !home);
    el.accueil.hidden = !home;
    el.vue.hidden = home;
    var h = location.hash.slice(1);
    document.querySelectorAll('.nav a').forEach(function (a) {
      var target = a.getAttribute('href').slice(1);
      if (h.indexOf(target) === 0 || (target === 'candidats' && h.indexOf('candidat=') === 0)) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    hideSuggestions();
  }
  function vue() {
    show(false);
    el.vue.textContent = '';
    scrollTop();
    return el.vue;
  }
  function etiquette(theme) {
    var a = themeStyle(link('etiquette', null, 'theme=' + theme.id), theme.id);
    a.appendChild(icon(THEMES[theme.id][2]));
    a.appendChild(document.createTextNode(theme.label));
    return a;
  }
  function partager() {
    var url = location.href;
    if (navigator.share) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(function () { toast('Lien copié'); })
      .catch(function () { toast(url); });
  }
  function boutonPartage() {
    var b = button('bouton', null, partager);
    b.appendChild(icon(PARTAGE));
    b.appendChild(document.createTextNode('Partager'));
    return b;
  }
  function charge(text) { return node('p', 'charge', text); }
  function erreur(zone) {
    return function (e) {
      zone.textContent = '';
      var box = node('div', 'aucun');
      box.appendChild(node('p', null, 'Impossible de charger les données (' + e.message + ').'));
      box.appendChild(button('bouton', 'Recharger la page', function () { location.reload(); }));
      zone.appendChild(box);
    };
  }

  // ---------- Home ----------
  var COURT = {
    'retraite-age': 'Âge de la retraite', smic: 'SMIC', 'immigration-chiffres': 'Immigration',
    nucleaire: 'Nucléaire', deficit: 'Dette publique', 'ia-regulation': 'Intelligence artificielle',
    ecole: 'École', 'union-europeenne': 'Europe'
  };
  function renderAccueil() {
    POPULAIRES.forEach(function (id) {
      if (S.byId[id]) el.populaires.appendChild(link('puce', COURT[id] || S.byId[id].text, 'question=' + id));
    });
    S.candidates.forEach(function (c) {
      var a = link(null, null, 'candidat=' + c.id);
      a.appendChild(photo(c));
      a.appendChild(node('span', null, surname(c.name)));
      a.setAttribute('aria-label', c.name + ', ' + c.party);
      el.trombi.appendChild(a);
    });
    S.index.themes.forEach(function (t) {
      var a = themeStyle(link('theme', null, 'theme=' + t.id), t.id);
      a.appendChild(icon(THEMES[t.id][2]));
      a.appendChild(node('strong', null, t.label));
      a.appendChild(node('small', null, t.questions.length + ' questions'));
      el.themes.appendChild(a);
    });
  }

  // ---------- Theme ----------
  function pile(ids, max) {
    var box = node('span', 'pile');
    ids.slice(0, max).forEach(function (id) { box.appendChild(photo(S.candidateById[id], 'xs')); });
    box.appendChild(node('small', null, ids.length + ' sur ' + S.candidates.length));
    return box;
  }
  function renderTheme(t) {
    var v = vue();
    var fil = node('div', 'fil');
    fil.appendChild(link('etiquette', '← Accueil', ''));
    v.appendChild(fil);
    var h = themeStyle(node('h1', 'titre'), t.id);
    h.textContent = t.label;
    v.appendChild(h);
    v.appendChild(node('p', 'chapo', 'Choisis une question. Les visages montrent qui en parle dans ses textes.'));
    var list = node('div', 'questions');
    t.questions.forEach(function (q) {
      var a = link('question', null, 'question=' + q.id);
      a.appendChild(node('strong', null, q.text));
      a.appendChild(pile(q.found || [], 5));
      list.appendChild(a);
    });
    v.appendChild(list);
    var autres = node('div', 'sous-bloc');
    autres.appendChild(node('h2', null, 'Autres thèmes'));
    var p = node('div', 'puces');
    S.index.themes.forEach(function (o) { if (o.id !== t.id) p.appendChild(etiquette(o)); });
    autres.appendChild(p);
    v.appendChild(autres);
  }

  // ---------- Answers (question and free search) ----------
  // Face filter: nobody selected = everybody shown. Tapping faces keeps
  // only those; faces of silent candidates are greyed and inactive.
  function visages(answers, onChange) {
    var box = node('div', 'visages');
    var head = node('div', 'visages-tete');
    var label = node('span', null, 'Comparer seulement certains candidats');
    var gris = S.candidates.some(function (c) { return !(answers[c.id] || []).length; });
    var reset = button(null, 'Tout le monde', function () { S.filtre.clear(); refresh(); });
    reset.hidden = true;
    head.appendChild(label);
    head.appendChild(reset);
    box.appendChild(head);
    var row = node('div', 'visages-rang');
    S.candidates.forEach(function (c) {
      var has = (answers[c.id] || []).length > 0;
      var b = button('visage' + (has ? '' : ' muet'), null, function () {
        if (S.filtre.has(c.id)) S.filtre.delete(c.id); else S.filtre.add(c.id);
        refresh();
      });
      b.dataset.id = c.id;
      b.disabled = !has;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', c.name + (has ? '' : ' (rien trouvé)'));
      b.title = c.name + (has ? '' : ' : rien trouvé sur ce sujet');
      b.appendChild(photo(c, 's'));
      b.appendChild(node('span', null, surname(c.name)));
      row.appendChild(b);
    });
    box.appendChild(row);
    function refresh(quiet) {
      var n = S.filtre.size;
      box.classList.toggle('choix', n > 0);
      reset.hidden = !n;
      label.textContent = n ? n + ' sélectionné' + (n > 1 ? 's' : '') : 'Choisis des visages pour comparer' + (gris ? ' (en gris : rien trouvé)' : '');
      row.querySelectorAll('.visage').forEach(function (b) { b.setAttribute('aria-pressed', String(S.filtre.has(b.dataset.id))); });
      onChange(quiet);
    }
    box.refresh = refresh;
    return box;
  }

  function reponses(zone, answers, terms, emptyHint) {
    S.filtre = new Set(S.preset || []);
    S.preset = null;
    var termSet = new Set(terms);
    var withQuotes = S.candidates.filter(function (c) { return (answers[c.id] || []).length; });
    var silent = S.candidates.filter(function (c) { return !(answers[c.id] || []).length; });
    if (!withQuotes.length) {
      var none = node('div', 'aucun');
      none.appendChild(node('strong', null, 'Aucun passage trouvé sur ce sujet.'));
      none.appendChild(node('p', null, emptyHint || 'Essaie un autre mot ou une question plus simple.'));
      none.appendChild(link('bouton', 'Explorer par thème', ''));
      zone.appendChild(none);
      return;
    }
    var list = node('div', 'reponses');
    var outils = node('div', 'outils');
    var toutOuvrir = button('bouton', 'Tout déplier', function () {
      var open = toutOuvrir.dataset.open !== '1';
      list.querySelectorAll('.reponse:not([hidden])').forEach(function (r) { r.ouvrir(open); });
      toutOuvrir.dataset.open = open ? '1' : '';
      toutOuvrir.textContent = open ? 'Tout replier' : 'Tout déplier';
    });
    outils.appendChild(toutOuvrir);
    outils.appendChild(boutonPartage());
    zone.appendChild(outils);
    var muets = null;
    function apply() {
      var on = S.filtre.size > 0;
      list.querySelectorAll('.reponse').forEach(function (r) { r.hidden = on && !S.filtre.has(r.dataset.id); });
      if (muets) muets.hidden = on && !silent.some(function (c) { return S.filtre.has(c.id); });
      // Keep the selection in the link, so "Partager" shares it.
      var h = location.hash.slice(1).replace(/&avec=[^&]*/, '');
      if (on) h += '&avec=' + Array.from(S.filtre).join(',');
      if (h !== location.hash.slice(1)) history.replaceState(null, '', '#' + h);
    }
    var faces = visages(answers, apply);
    zone.appendChild(faces);
    withQuotes.forEach(function (c) { list.appendChild(reponse(c, answers[c.id], termSet)); });
    zone.appendChild(list);
    if (silent.length) { muets = silence(silent); zone.appendChild(muets); }
    faces.refresh(true);
  }

  // One candidate: photo, name and the key sentence; the rest on tap.
  function reponse(c, hits, terms) {
    var art = node('article', 'reponse');
    art.dataset.id = c.id;
    var tete = button('reponse-tete');
    tete.setAttribute('aria-expanded', 'false');
    tete.appendChild(photo(c, 's'));
    var mid = node('div');
    var qui = node('div', 'reponse-qui');
    qui.appendChild(node('strong', null, c.name));
    qui.appendChild(node('small', null, c.party));
    var p = partial(c);
    if (p) qui.appendChild(node('span', 'badge', p));
    mid.appendChild(qui);
    var apercu = node('p', 'apercu');
    highlight(apercu, keyOf(hits[0]), terms);
    mid.appendChild(apercu);
    tete.appendChild(mid);
    tete.appendChild(icon(CHEVRON, 'chevron'));
    art.appendChild(tete);

    var detail = null;
    art.ouvrir = function (open) {
      if (open && !detail) { detail = details(c, hits, terms); art.appendChild(detail); }
      if (detail) detail.hidden = !open;
      art.classList.toggle('ouverte', open);
      tete.setAttribute('aria-expanded', String(open));
    };
    tete.addEventListener('click', function () { art.ouvrir(!art.classList.contains('ouverte')); });
    return art;
  }
  function keyOf(h) { var k = (h.key || '').trim(); return k && k.length < h.text.length ? k : h.text; }

  function details(c, hits, terms) {
    var d = node('div', 'detail');
    hits.forEach(function (h, i) {
      var fig = citation(h, c, terms);
      if (i > 0) fig.hidden = true;
      d.appendChild(fig);
    });
    var pied = node('div', 'detail-pied');
    if (hits.length > 1) {
      var n = hits.length - 1;
      var plus = button('bouton', '+ ' + n + ' autre' + (n > 1 ? 's' : '') + ' passage' + (n > 1 ? 's' : ''), function () {
        d.querySelectorAll('.citation[hidden]').forEach(function (f) { f.hidden = false; });
        plus.remove();
      });
      pied.appendChild(plus);
    }
    pied.appendChild(link('bouton', 'Tout son programme →', 'candidat=' + c.id));
    d.appendChild(pied);
    return d;
  }

  // A quote: the key sentence, the whole passage on demand, the source.
  function citation(h, c, terms) {
    var fig = node('figure', 'citation');
    var key = keyOf(h);
    var quote = node('blockquote', 'cle');
    highlight(quote, key, terms);
    fig.appendChild(quote);
    var cap = source(h, c);
    if (key !== h.text) {
      var ctx = node('div', 'contexte');
      ctx.hidden = true;
      var i = h.text.indexOf(key);
      if (i >= 0) {
        highlight(ctx, h.text.slice(0, i), terms);
        var m = node('span', 'cle-ctx');
        highlight(m, key, terms);
        ctx.appendChild(m);
        highlight(ctx, h.text.slice(i + key.length), terms);
      } else highlight(ctx, h.text, terms);
      var toggle = button('lien', 'Lire le passage entier', function () {
        ctx.hidden = !ctx.hidden;
        quote.hidden = !ctx.hidden;
        toggle.textContent = ctx.hidden ? 'Lire le passage entier' : 'Revenir à la phrase clé';
        toggle.setAttribute('aria-expanded', String(!ctx.hidden));
      });
      toggle.setAttribute('aria-expanded', 'false');
      fig.appendChild(ctx);
      cap.insertBefore(toggle, cap.firstChild);
    }
    fig.appendChild(cap);
    return fig;
  }
  function source(h, c) {
    var doc = c.documents.filter(function (d) { return d.title === h.document; })[0] || {};
    var cap = node('figcaption', 'source');
    var span = node('span', null, 'Source : ');
    var a = node('a', null, h.document + (h.section ? ', ' + h.section : h.page ? ', page ' + h.page : ''));
    a.href = h.section ? h.source_url : h.source_url + (h.page ? '#page=' + h.page : '');
    a.target = '_blank';
    a.rel = 'noopener';
    span.appendChild(a);
    if (doc.published) span.appendChild(document.createTextNode(' (' + formatDate(doc.published) + ')'));
    cap.appendChild(span);
    return cap;
  }
  function highlight(target, text, terms) {
    var parts = text.split(/([\p{L}\p{N}]+)/u);
    parts.forEach(function (part, i) {
      var t = i % 2 === 1 ? stem(fold(part)) : '';
      if (t && (t.length >= 4 || SHORT_KEYWORDS.has(t)) && terms.has(t)) target.appendChild(node('mark', null, part));
      else if (part) target.appendChild(document.createTextNode(part));
    });
  }

  function silence(list) {
    var box = node('div', 'silence');
    box.appendChild(node('strong', null, 'Rien trouvé dans les textes de ' + (list.length > 1 ? 'ces ' + list.length + ' candidats' : 'ce candidat')));
    var noms = node('div', 'silence-noms');
    list.forEach(function (c) {
      var a = link(null, null, 'candidat=' + c.id);
      a.appendChild(photo(c, 'xs'));
      a.appendChild(document.createTextNode(c.name));
      var p = partial(c);
      if (p) a.appendChild(node('em', null, p));
      noms.appendChild(a);
    });
    box.appendChild(noms);
    box.appendChild(node('small', null, 'Ça ne veut pas dire qu’ils n’ont pas d’avis : soit leurs textes publiés n’en parlent pas, soit l’outil l’a manqué. Leur fiche liste leurs sources.'));
    return box;
  }

  function renderQuestion(q, note) {
    var v = vue();
    var fil = node('div', 'fil');
    fil.appendChild(etiquette(q.theme));
    v.appendChild(fil);
    v.appendChild(node('h1', 'titre', q.text));
    if (note) v.appendChild(note);
    var chapo = node('p', 'chapo');
    v.appendChild(chapo);
    var zone = node('div');
    zone.appendChild(charge('Chargement des citations…'));
    v.appendChild(zone);
    var load = S.answers[q.id] ? Promise.resolve(S.answers[q.id]) : getJSON('answers/' + q.id + '.json');
    load.then(function (answers) {
      S.answers[q.id] = answers;
      zone.textContent = '';
      var n = S.candidates.filter(function (c) { return (answers[c.id] || []).length; }).length;
      chapo.textContent = n + ' candidats sur ' + S.candidates.length + ' en parlent dans leurs textes. Ouvre une réponse pour lire la suite et la source.';
      reponses(zone, answers, topicTokens(q.text + ' ' + q.search));
      var autres = node('div', 'sous-bloc');
      autres.appendChild(node('h2', null, 'Sur le même thème'));
      var p = node('div', 'puces');
      q.theme.questions.forEach(function (o) { if (o.id !== q.id) p.appendChild(link('puce', o.text, 'question=' + o.id)); });
      autres.appendChild(p);
      v.appendChild(autres);
    }).catch(erreur(zone));
  }

  // "que pense Mélenchon de la police" : keep the topic for the search
  // and preselect the candidates named.
  function namedCandidates(text) {
    var f = ' ' + fold(text).replace(/[^a-z0-9-]+/g, ' ') + ' ';
    var found = [];
    S.candidates.forEach(function (c) {
      var names = [fold(surname(c.name)), fold(c.name)];
      names.forEach(function (n) {
        if (f.indexOf(' ' + n + ' ') >= 0) { f = f.replace(' ' + n + ' ', ' '); if (found.indexOf(c.id) < 0) found.push(c.id); }
      });
      var first = fold(c.name.split(' ')[0]);
      if (found.indexOf(c.id) >= 0) f = f.replace(' ' + first + ' ', ' ');
    });
    return { ids: found, rest: f.trim() };
  }

  function renderFree(text, forceFree) {
    el.q.value = text;
    var named = namedCandidates(text);
    if (named.ids.length) {
      if (!topicTokens(named.rest).length) {
        if (named.ids.length === 1) { location.replace('#candidat=' + named.ids[0]); return; }
        location.replace('#candidats'); return;
      }
      S.preset = named.ids;
      text = named.rest;
    }
    var match = matchQuestions(text, 3);
    // A close library question gives better answers than the free search.
    var clear = match.length && (match[0].score >= 0.75 ||
      (match[0].score >= 0.35 && (match.length === 1 || match[0].score >= 1.6 * match[1].score)));
    if (!forceFree && clear) {
      var note = node('p', 'note');
      note.appendChild(document.createTextNode('Question préparée la plus proche de « ' + el.q.value + ' ». '));
      note.appendChild(link(null, 'Chercher plutôt ces mots exacts', 'q=' + encodeURIComponent(el.q.value) + '&libre=1'));
      renderQuestion(match[0].q, note);
      return;
    }
    var v = vue();
    var fil = node('div', 'fil');
    fil.appendChild(link('etiquette', 'Recherche libre', ''));
    v.appendChild(fil);
    v.appendChild(node('h1', 'titre', '« ' + el.q.value + ' »'));
    v.appendChild(node('p', 'chapo', 'Recherche calculée dans ton navigateur, moins précise que les questions préparées : ouvre le passage entier avant de conclure.'));
    if (match.length) {
      var near = node('div', 'note');
      near.appendChild(node('strong', null, 'Questions préparées proches'));
      var p = node('div', 'puces');
      p.style.marginTop = '8px';
      match.forEach(function (x) { p.appendChild(link('puce', x.q.text, 'question=' + x.q.id)); });
      near.appendChild(p);
      v.appendChild(near);
    }
    var zone = node('div');
    zone.appendChild(charge('Lecture des programmes (une seule fois, quelques secondes)…'));
    v.appendChild(zone);
    loadFree().then(function (engine) {
      var terms = topicTokens(text);
      if (!terms.length) terms = tokenize(text);
      var fixed = correct(terms);
      terms = fixed.tokens;
      var weights = forceFree ? new Map(terms.map(function (t) { return [t, 1]; })) : expand(terms, engine);
      var answers = {};
      S.candidates.forEach(function (c) {
        var ix = engine.byCandidate[c.id];
        answers[c.id] = ix && ix.passages.length ? freeSearch(ix, terms, engine, weights, forceFree) : [];
      });
      zone.textContent = '';
      if (fixed.fixes.length) zone.appendChild(node('p', 'note', 'Orthographe corrigée : ' + fixed.fixes.join(', ')));
      reponses(zone, answers, Array.from(weights.keys()), 'Essaie un autre mot, ou choisis une question préparée.');
    }).catch(erreur(zone));
  }

  // ---------- Candidate page ----------
  function creditOf(c) {
    var cr = S.credits[c.id];
    if (!cr) return null;
    var p = node('span', 'credit', 'Photo : ' + cr.author + ', ' + cr.license + ', ');
    var a = node('a', null, 'Wikimedia Commons');
    a.href = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(cr.file.replace(/ /g, '_'));
    a.target = '_blank';
    a.rel = 'noopener';
    p.appendChild(a);
    return p;
  }
  var KIND_TEXT = { programme: 'programme', partiel: 'texte partiel', discours: 'discours' };
  function docsList(c) {
    var ul = node('ul', 'docs');
    c.documents.forEach(function (d) {
      var li = node('li');
      var a = node('a', null, d.title);
      a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
      li.appendChild(a);
      li.appendChild(node('small', null, KIND_TEXT[d.kind] + (d.published ? ', publié le ' + formatDate(d.published) : '')));
      ul.appendChild(li);
    });
    if (!c.documents.length) ul.appendChild(node('li', null, 'Aucun texte intégré pour l’instant.'));
    return ul;
  }
  function renderCandidat(c) {
    var v = vue();
    var fil = node('div', 'fil');
    fil.appendChild(link('etiquette', '← Tous les candidats', 'candidats'));
    v.appendChild(fil);
    var fiche = node('div', 'fiche');
    fiche.appendChild(photo(c, 'l'));
    var who = node('div');
    who.appendChild(node('h1', null, c.name));
    who.appendChild(node('p', null, c.party));
    var cr = creditOf(c);
    if (cr) who.appendChild(cr);
    fiche.appendChild(who);
    v.appendChild(fiche);
    if (c.note) v.appendChild(node('p', 'note', c.note));
    var zone = node('div');
    zone.appendChild(charge('Chargement…'));
    v.appendChild(zone);
    var load = S.byCandidate[c.id] ? Promise.resolve(S.byCandidate[c.id]) : getJSON('candidates/' + c.id + '.json');
    load.then(function (data) {
      S.byCandidate[c.id] = data;
      zone.textContent = '';
      var total = Object.keys(data).filter(function (k) { return data[k].length; }).length;
      zone.appendChild(node('p', 'chapo', total
        ? 'Ses réponses à ' + total + ' des ' + S.questions.length + ' questions, rangées par thème. Ouvre un thème pour lire.'
        : 'Aucun passage retenu pour les questions préparées.'));
      S.index.themes.forEach(function (t) {
        var qs = t.questions.filter(function (q) { return (data[q.id] || []).length; });
        if (!qs.length) return;
        var det = node('details', 'accordeon');
        var sum = themeStyle(node('summary'), t.id);
        sum.appendChild(icon(THEMES[t.id][2]));
        sum.appendChild(node('span', null, t.label));
        sum.appendChild(node('small', null, qs.length + ' / ' + t.questions.length));
        sum.appendChild(icon(CHEVRON, 'chevron'));
        det.appendChild(sum);
        var corps = node('div', 'accordeon-corps');
        det.addEventListener('toggle', function () {
          if (!det.open || corps.children.length) return;
          qs.forEach(function (q) {
            var h = data[q.id][0];
            var row = node('div', 'ligne-q');
            row.appendChild(link(null, q.text, 'question=' + q.id));
            var terms = new Set(topicTokens(q.text + ' ' + q.search));
            row.appendChild(citation(h, c, terms));
            corps.appendChild(row);
          });
        });
        det.appendChild(corps);
        zone.appendChild(det);
      });
      var src = node('div', 'sous-bloc');
      src.appendChild(node('h2', null, 'Ses sources'));
      src.appendChild(docsList(c));
      zone.appendChild(src);
    }).catch(erreur(zone));
  }

  function renderCandidats() {
    var v = vue();
    v.appendChild(node('h1', 'titre', 'Les candidats'));
    v.appendChild(node('p', 'chapo', 'Les ' + S.candidates.length + ' personnalités testées dans le dernier sondage publié (Toluna Harris Interactive, 15 au 17 décembre 2026). La liste officielle sera arrêtée par le Conseil constitutionnel en mars 2027. Ordre alphabétique.'));
    var g = node('div', 'grille-cand');
    S.candidates.forEach(function (c) {
      var a = link('carte-cand', null, 'candidat=' + c.id);
      a.appendChild(photo(c));
      a.appendChild(node('strong', null, c.name));
      a.appendChild(node('small', null, c.party));
      var p = partial(c);
      if (p) a.appendChild(node('span', 'badge', p));
      g.appendChild(a);
    });
    v.appendChild(g);
  }

  function renderMethode(anchor) {
    var v = vue();
    v.appendChild(node('h1', 'titre', 'Comment ça marche'));
    v.appendChild(node('p', 'chapo', 'Politiks ne résume pas et ne donne pas d’avis : il montre ce que les candidats ont écrit, avec le lien vers le texte d’origine.'));
    var et = node('div', 'etapes');
    [
      ['On rassemble leurs textes', 'Uniquement ce que les candidats ou leurs partis publient : programme, site de campagne, livrets, et pour Marine Le Pen ses discours, faute de programme publié. Pas d’articles de presse.'],
      ['On pose les mêmes questions à tous', S.questions.length + ' questions préparées. Pour chacune, un modèle de langage lit les passages qui nomment le sujet et garde les plus pertinents, avec la phrase qui répond le mieux. Tout est calculé à l’avance, une fois.'],
      ['Tu lis, tu compares, tu vérifies', 'Une phrase par candidat d’abord, le passage entier et la source au toucher. Une question tapée librement est rapprochée des questions préparées, sinon ton navigateur cherche lui-même (moins précis).']
    ].forEach(function (b) {
      var d = node('div', 'etape');
      d.appendChild(node('strong', null, b[0]));
      d.appendChild(node('p', null, b[1]));
      et.appendChild(d);
    });
    v.appendChild(et);
    var lim = node('div', 'sous-bloc');
    lim.appendChild(node('h2', null, 'Ce que l’outil ne dit pas'));
    [
      '« Rien trouvé » ne veut pas dire « pas de position » : le candidat peut s’être exprimé ailleurs (interview, débat) ou ne pas avoir encore publié son programme.',
      'Une phrase sortie de son contexte peut tromper : le passage entier et la source sont là pour ça.',
      'Neutralité : ordre alphabétique, mêmes questions et même nombre de citations au maximum pour tous. Aucun candidat n’est mis en avant.'
    ].forEach(function (t) { lim.appendChild(node('p', 'note', t)); });
    v.appendChild(lim);
    var cr = node('div', 'sous-bloc');
    cr.id = 'methode-photos';
    cr.appendChild(node('h2', null, 'Crédits photos'));
    cr.appendChild(node('p', 'chapo', 'Portraits issus de Wikimedia Commons, sous licence libre, recadrés sans retouche.'));
    var ul = node('ul', 'credits');
    S.candidates.forEach(function (c) {
      var li = node('li');
      li.appendChild(photo(c, 'xs'));
      var t = node('span', null, c.name + ' : ');
      var x = creditOf(c);
      if (x) t.appendChild(x);
      li.appendChild(t);
      ul.appendChild(li);
    });
    cr.appendChild(ul);
    v.appendChild(cr);
    if (anchor) setTimeout(function () { cr.scrollIntoView(); }, 30);
  }

  // ---------- Router ----------
  function route() {
    var h = location.hash.slice(1);
    var params = new URLSearchParams(h.indexOf('=') >= 0 ? h : '');
    var theme = params.get('theme') && S.themeById[params.get('theme')];
    var cand = params.get('candidat') && S.candidateById[params.get('candidat')];
    S.preset = params.get('avec') ? params.get('avec').split(',').filter(function (id) { return S.candidateById[id]; }) : null;
    if (params.get('question') && S.byId[params.get('question')]) { el.q.value = ''; renderQuestion(S.byId[params.get('question')]); }
    else if (theme) { el.q.value = ''; renderTheme(theme); }
    else if (cand) { el.q.value = ''; renderCandidat(cand); }
    else if (params.get('q')) renderFree(params.get('q'), params.get('libre') === '1');
    else if (h === 'candidats') renderCandidats();
    else if (h === 'methode' || h === 'methode-photos') renderMethode(h === 'methode-photos');
    else { el.q.value = ''; show(true); }
  }

  // ---------- Start ----------
  window.addEventListener('scroll', function () {
    document.querySelector('.haut').classList.toggle('ombre', window.scrollY > 4);
  }, { passive: true });

  Promise.all([getJSON('index.json'), fetch(PHOTOS + 'credits.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })]).then(function (res) {
    var index = res[0];
    S.credits = res[1];
    S.index = index;
    S.candidates = index.candidates;
    S.candidates.forEach(function (c) { S.candidateById[c.id] = c; });
    index.themes.forEach(function (t) {
      S.themeById[t.id] = t;
      t.questions.forEach(function (q) { q.theme = t; S.questions.push(q); S.byId[q.id] = q; });
    });
    el.maj.textContent = S.candidates.length + ' candidats · textes mis à jour le ' + formatDate(index.generated_on);
    renderAccueil();
    // Words of the texts, for the typo tolerance (before any search).
    var words = index.static_vectors ? getJSON('static/vocab.json').then(function (v) { addKnown(v.tokens); }).catch(function () {}) : Promise.resolve();
    words.then(route);
  }).catch(function (e) {
    el.accueil.textContent = '';
    el.accueil.appendChild(node('p', 'aucun', 'Impossible de charger les données (' + e.message + ').'));
  });

  window.addEventListener('hashchange', route);
  el.q.addEventListener('input', renderSuggestions);
  el.q.addEventListener('focus', renderSuggestions);
  el.q.addEventListener('keydown', function (e) {
    var items = Array.from(el.suggestions.querySelectorAll('a'));
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); items[0].focus(); }
    if (e.key === 'Escape') hideSuggestions();
  });
  el.suggestions.addEventListener('keydown', function (e) {
    var items = Array.from(el.suggestions.querySelectorAll('a')), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[i]).focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || el.q).focus(); }
    if (e.key === 'Escape') { hideSuggestions(); el.q.focus(); }
  });
  document.addEventListener('click', function (e) { if (!el.form.contains(e.target)) hideSuggestions(); });
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = el.q.value.trim();
    if (!tokenize(text).length) return;
    el.q.blur();
    var target = 'q=' + encodeURIComponent(text);
    if (location.hash.slice(1) === target) route(); else location.hash = target;
  });
})();
