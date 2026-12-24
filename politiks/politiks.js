// Politiks: ask a question, read what each candidate actually wrote.
//
// Data comes from the offline pipeline (repo politiks-comparateur):
//   data/index.json            candidates, themes, question library
//   data/answers/<id>.json     quotes for one library question, chosen
//                              offline by semantic search + reranking
//   data/passages/<id>.json    every passage of one candidate (free search)
//   data/static/vocab.json     word list of the static word vectors
//   data/static/vectors.bin    int8 word vectors (free search by meaning)
//
// Free search runs in the browser: BM25 (same as search.py) blended with
// a similarity computed from the static word vectors. No server, no
// model download, no tracking. All external text is set with textContent.
(function () {
  'use strict';

  var DATA = '/politiks/data/';
  var KEEP = 3;
  var POPULAIRES = ['retraite-age', 'smic', 'immigration-chiffres', 'nucleaire', 'deficit', 'ia-regulation', 'ecole', 'union-europeenne'];

  var S = {
    index: null,
    questions: [],        // flat list, with .theme
    byId: {},
    candidates: [],
    candidateById: {},
    answers: {},          // cache of answers/<id>.json
    free: null,           // free-search engine once loaded
    filtre: null          // Set of selected candidate ids
  };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    etat: $('etat'), q: $('q'), form: $('recherche'), suggestions: $('suggestions'),
    accueil: $('accueil'), theme: $('vue-theme'), resultats: $('vue-resultats'),
    candidats: $('vue-candidats'), hero: $('hero'), populaires: $('populaires'),
    themes: $('themes'), maj: $('maj'), methode: $('methode-texte'), toast: $('toast')
  };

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
    if (text != null) n.textContent = text;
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
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }
  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('visible');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.toast.classList.remove('visible'); }, 2200);
  }
  function initials(name) {
    var parts = name.replace(/^(.*) de /, '$1 ').split(' ');
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function surname(name) {
    var m = name.match(/ (de |Le |Dupont-)?([^ ]+)$/);
    return m ? (m[1] && m[1] !== 'de ' ? m[1] : '') + m[2] : name;
  }

  // ---------- Candidate filter ----------
  // The filter lives for one page: a new question starts with everyone.
  function resetFiltre() {
    S.filtre = new Set(S.candidates.map(function (c) { return c.id; }));
  }
  function filtreBar(onChange) {
    var bar = node('div', 'pk-filtre');
    var label = node('p', 'pk-filtre-titre');
    var row = node('div', 'pk-filtre-puces');
    function refreshLabel() {
      var all = S.filtre.size === S.candidates.length;
      label.textContent = all
        ? 'Tous les candidats (' + S.candidates.length + ') · touche un nom pour ne voir que lui'
        : 'Filtre : ' + S.filtre.size + ' candidat' + (S.filtre.size > 1 ? 's' : '') + ' sur ' + S.candidates.length;
      bar.classList.toggle('actif', !all);
      tous.hidden = all;
    }
    S.candidates.forEach(function (c) {
      var b = button('pk-puce-cand', null, function () {
        // First click from "everyone": keep only this one. Then each
        // click adds or removes a candidate.
        if (S.filtre.size === S.candidates.length) S.filtre = new Set([c.id]);
        else if (S.filtre.has(c.id)) { if (S.filtre.size > 1) S.filtre.delete(c.id); }
        else S.filtre.add(c.id);
        row.querySelectorAll('.pk-puce-cand').forEach(function (x) { x.setAttribute('aria-pressed', String(S.filtre.has(x.dataset.id))); });
        refreshLabel(); onChange();
      });
      b.appendChild(node('span', 'pk-avatar pk-avatar-mini', initials(c.name)));
      b.appendChild(document.createTextNode(surname(c.name)));
      b.dataset.id = c.id;
      b.setAttribute('aria-pressed', String(S.filtre.has(c.id)));
      b.title = c.name + ' · ' + c.party;
      row.appendChild(b);
    });
    var tous = button('pk-lien', 'voir tous', function () {
      S.candidates.forEach(function (c) { S.filtre.add(c.id); });
      row.querySelectorAll('.pk-puce-cand').forEach(function (b) { b.setAttribute('aria-pressed', 'true'); });
      refreshLabel(); onChange();
    });
    refreshLabel();
    var head = node('div', 'pk-filtre-tete');
    head.appendChild(label);
    head.appendChild(tous);
    bar.appendChild(head);
    bar.appendChild(row);
    return bar;
  }

  // ---------- Views ----------
  function show(view) {
    [el.accueil, el.theme, el.resultats, el.candidats].forEach(function (v) { v.hidden = v !== view; });
    el.hero.classList.toggle('compact', view !== el.accueil);
    hideSuggestions();
  }

  function renderAccueil() {
    el.populaires.textContent = '';
    POPULAIRES.forEach(function (id) {
      var q = S.byId[id];
      if (q) el.populaires.appendChild(link('pk-puce', q.text, 'question=' + q.id));
    });
    el.themes.textContent = '';
    S.index.themes.forEach(function (t) {
      var a = link('pk-tuile', null, 'theme=' + t.id);
      a.appendChild(node('span', 'pk-tuile-nom', t.label));
      a.appendChild(node('span', 'pk-tuile-nb', t.questions.length + ' questions'));
      el.themes.appendChild(a);
    });
  }

  function renderTheme(theme) {
    el.theme.textContent = '';
    el.theme.appendChild(link('pk-retour', '← tous les thèmes', ''));
    el.theme.appendChild(node('h2', 'pk-titre', theme.label));
    var list = node('div', 'pk-liste-questions');
    theme.questions.forEach(function (q) {
      var a = link('pk-question', null, 'question=' + q.id);
      a.appendChild(node('span', 'pk-question-texte', q.text));
      a.appendChild(node('span', 'pk-question-meta', q.found.length + ' candidat' + (q.found.length > 1 ? 's' : '') + ' en parlent'));
      list.appendChild(a);
    });
    el.theme.appendChild(list);
  }

  function enTete(container, kicker, title, extra) {
    var head = node('div', 'pk-entete');
    if (kicker) head.appendChild(kicker);
    head.appendChild(node('h2', 'pk-titre', title));
    if (extra) head.appendChild(extra);
    var actions = node('div', 'pk-actions');
    actions.appendChild(button('pk-lien', 'partager', partager));
    head.appendChild(actions);
    container.appendChild(head);
  }

  function partager() {
    var url = location.href;
    if (navigator.share) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(function () { toast('Lien copié'); })
      .catch(function () { toast(url); });
  }

  // One question of the library: quotes picked offline.
  function renderQuestion(q, note) {
    resetFiltre();
    show(el.resultats);
    el.resultats.textContent = '';
    var kicker = link('pk-retour', '← ' + q.theme.label, 'theme=' + q.theme.id);
    enTete(el.resultats, kicker, q.text, note);
    var zone = node('div', 'pk-zone');
    el.resultats.appendChild(zone);
    zone.appendChild(node('p', 'pk-charge', 'chargement des citations'));
    var load = S.answers[q.id] ? Promise.resolve(S.answers[q.id]) : getJSON('answers/' + q.id + '.json');
    load.then(function (answers) {
      S.answers[q.id] = answers;
      zone.textContent = '';
      var grid = node('div', 'pk-grille');
      function draw() {
        grid.textContent = '';
        cartes(grid, answers, topicTokens(q.text + ' ' + q.search));
      }
      zone.appendChild(filtreBar(draw));
      zone.appendChild(grid);
      draw();
      zone.appendChild(autresQuestions(q));
    }).catch(erreur);
    scrollTop();
  }

  function autresQuestions(q) {
    var box = node('div', 'pk-autres');
    box.appendChild(node('h3', 'pk-titre-bloc', 'Sur le même thème'));
    q.theme.questions.forEach(function (o) {
      if (o.id !== q.id) box.appendChild(link('pk-puce', o.text, 'question=' + o.id));
    });
    return box;
  }

  // Candidates with quotes get a card; the others share one compact line
  // at the end, so silence takes less room than answers. Both groups stay
  // in alphabetical order.
  function cartes(grid, answers, terms) {
    var silent = [];
    S.candidates.forEach(function (c) {
      if (!S.filtre.has(c.id)) return;
      var hits = answers[c.id] || [];
      if (hits.length) grid.appendChild(carte(c, hits, new Set(terms)));
      else silent.push(c);
    });
    if (!grid.children.length) {
      var none = node('div', 'pk-aucun');
      none.appendChild(node('p', null, 'Aucun passage trouvé sur ce sujet dans les textes intégrés.'));
      var tip = node('p', 'pk-note');
      tip.appendChild(document.createTextNode('Essaie un autre mot, une question plus simple, ou '));
      tip.appendChild(link('pk-lien', 'explore les thèmes', ''));
      tip.appendChild(document.createTextNode('.'));
      none.appendChild(tip);
      grid.appendChild(none);
    }
    if (silent.length) grid.appendChild(silencieux(silent));
  }

  function silencieux(list) {
    var box = node('div', 'pk-silence');
    box.appendChild(node('h3', 'pk-titre-bloc', 'Rien trouvé dans leurs textes'));
    var ul = node('ul');
    list.forEach(function (c) {
      var li = node('li');
      li.appendChild(node('span', 'pk-avatar pk-avatar-mini', initials(c.name)));
      li.appendChild(node('span', 'pk-silence-nom', c.name));
      var why = !c.documents.length ? 'aucun texte publié'
        : c.documents.every(function (d) { return d.kind !== 'programme'; }) ? 'pas de programme complet publié' : null;
      if (why) li.appendChild(node('small', null, why));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    box.appendChild(node('p', 'pk-note', 'Cela ne veut pas dire qu’ils n’ont pas d’avis : l’outil n’a retenu aucun passage de leurs textes intégrés sur ce sujet, et il peut en manquer. Voir leurs sources en bas de page.'));
    return box;
  }

  var KIND_LABEL = { programme: null, partiel: 'textes partiels', discours: 'discours' };

  function carte(c, hits, terms) {
    var card = node('article', 'pk-carte' + (hits.length ? '' : ' vide'));
    var head = node('header', 'pk-carte-tete');
    head.appendChild(node('span', 'pk-avatar', initials(c.name)));
    var who = node('div', 'pk-qui');
    who.appendChild(node('h3', 'pk-nom', c.name));
    who.appendChild(node('span', 'pk-parti', c.party));
    head.appendChild(who);
    var kinds = c.documents.map(function (d) { return d.kind; });
    var badge = kinds.indexOf('programme') !== -1 ? null : KIND_LABEL[kinds[0]];
    if (badge) head.appendChild(node('span', 'pk-badge', badge));
    card.appendChild(head);

    if (!hits.length) {
      var p = node('p', 'pk-vide', c.documents.length
        ? 'Rien sur ce sujet dans ses textes intégrés.'
        : 'Aucun texte publié pour l’instant.');
      if (c.note) p.appendChild(node('small', null, c.note));
      card.appendChild(p);
      return card;
    }
    hits.forEach(function (h, i) { card.appendChild(citation(h, c, terms, i > 0)); });
    if (hits.length > 1) {
      var more = button('pk-plus', '+ ' + (hits.length - 1) + ' autre' + (hits.length > 2 ? 's' : '') + ' citation' + (hits.length > 2 ? 's' : ''), function () {
        card.querySelectorAll('.pk-citation[hidden]').forEach(function (f) { f.hidden = false; });
        more.remove();
      });
      card.appendChild(more);
    }
    return card;
  }

  // A quote: the key sentence first, the whole passage on demand.
  function citation(h, c, terms, hidden) {
    var fig = node('figure', 'pk-citation');
    fig.hidden = hidden;
    var key = (h.key || '').trim();
    var quote = node('blockquote', 'pk-cle');
    highlight(quote, key && key.length < h.text.length ? key : h.text, terms);
    fig.appendChild(quote);

    if (key && key.length < h.text.length) {
      var ctx = node('div', 'pk-contexte');
      ctx.hidden = true;
      var i = h.text.indexOf(key);
      if (i >= 0) {
        highlight(ctx, h.text.slice(0, i), terms);
        var m = node('mark', 'pk-cle-ctx');
        highlight(m, key, terms);
        ctx.appendChild(m);
        highlight(ctx, h.text.slice(i + key.length), terms);
      } else highlight(ctx, h.text, terms);
      var toggle = button('pk-lien pk-toggle', 'lire le passage entier', function () {
        ctx.hidden = !ctx.hidden;
        quote.hidden = !ctx.hidden;
        toggle.textContent = ctx.hidden ? 'lire le passage entier' : 'revenir à la citation';
        toggle.setAttribute('aria-expanded', String(!ctx.hidden));
      });
      toggle.setAttribute('aria-expanded', 'false');
      fig.appendChild(ctx);
      fig.appendChild(source(h, c, toggle));
    } else fig.appendChild(source(h, c));
    return fig;
  }

  function source(h, c, toggle) {
    var doc = c.documents.filter(function (d) { return d.title === h.document; })[0] || {};
    var line = node('figcaption', 'pk-source');
    var a = node('a');
    a.rel = 'noopener';
    a.target = '_blank';
    if (h.section) { a.href = h.source_url; a.textContent = h.section; }
    else { a.href = h.source_url + '#page=' + h.page; a.textContent = 'page ' + h.page; }
    line.appendChild(node('span', 'pk-source-doc', h.document + (doc.published ? ' (' + formatDate(doc.published) + ')' : '') + ' › '));
    line.appendChild(a);
    if (toggle) { line.appendChild(node('span', 'pk-sep', ' · ')); line.appendChild(toggle); }
    return line;
  }

  // Underline the words that match the question's topic words.
  function highlight(target, text, terms) {
    var parts = text.split(/([\p{L}\p{N}]+)/u);
    parts.forEach(function (part, i) {
      if (i % 2 === 1 && terms.has(stem(fold(part)))) target.appendChild(node('mark', null, part));
      else if (part) target.appendChild(document.createTextNode(part));
    });
  }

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
      var a = link('pk-suggestion', null, 'question=' + x.q.id);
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

  function renderFree(text, forceFree) {
    resetFiltre();
    show(el.resultats);
    el.q.value = text;
    var match = matchQuestions(text, 3);
    // A close library question gives better answers than the free search.
    // Redirect when the match is clear, or clearly ahead of the next one
    // ("je suis payé au smic, c'est quoi leurs propositions").
    var clear = match.length && (match[0].score >= 0.75 ||
      (match[0].score >= 0.35 && (match.length === 1 || match[0].score >= 1.6 * match[1].score)));
    if (!forceFree && clear) {
      var note = node('p', 'pk-note');
      note.appendChild(document.createTextNode('Résultats de la question la plus proche de « ' + text + ' ». '));
      note.appendChild(link('pk-lien', 'Chercher plutôt ces mots exacts', 'q=' + encodeURIComponent(text) + '&libre=1'));
      renderQuestion(match[0].q, note);
      return;
    }
    el.resultats.textContent = '';
    var sub = node('p', 'pk-note', 'Recherche libre, calculée dans ton navigateur : moins précise que les questions préparées. Vérifie le contexte avant de conclure.');
    enTete(el.resultats, link('pk-retour', '← accueil', ''), '« ' + text + ' »', sub);
    if (match.length) {
      var near = node('div', 'pk-proches');
      near.appendChild(node('span', 'pk-proches-titre', 'Questions préparées proches :'));
      match.forEach(function (x) { near.appendChild(link('pk-puce', x.q.text, 'question=' + x.q.id)); });
      el.resultats.appendChild(near);
    }
    var zone = node('div', 'pk-zone');
    zone.appendChild(node('p', 'pk-charge', 'chargement des programmes (une seule fois)'));
    el.resultats.appendChild(zone);
    scrollTop();
    loadFree().then(function (engine) {
      var answers = {};
      var terms = topicTokens(text);
      if (!terms.length) terms = tokenize(text);
      var fixed = correct(terms);
      terms = fixed.tokens;
      var weights = forceFree ? new Map(terms.map(function (t) { return [t, 1]; })) : expand(terms, engine);
      S.candidates.forEach(function (c) {
        var ix = engine.byCandidate[c.id];
        answers[c.id] = ix && ix.passages.length ? freeSearch(ix, terms, engine, weights, forceFree) : [];
      });
      zone.textContent = '';
      var extra = [];
      weights.forEach(function (_, t) { if (terms.indexOf(t) === -1) extra.push(t); });
      if (fixed.fixes.length) zone.appendChild(node('p', 'pk-note pk-aussi', 'Orthographe corrigée : ' + fixed.fixes.join(', ')));
      if (extra.length) zone.appendChild(node('p', 'pk-note pk-aussi', 'Cherché aussi : ' + extra.join(', ')));
      var grid = node('div', 'pk-grille');
      var marked = Array.from(weights.keys());
      function draw() { grid.textContent = ''; cartes(grid, answers, marked); }
      zone.appendChild(filtreBar(draw));
      zone.appendChild(grid);
      draw();
    }).catch(erreur);
  }

  // ---------- Candidates page ----------
  var KIND_TEXT = { programme: 'programme', partiel: 'texte partiel', discours: 'discours' };
  function renderCandidats() {
    show(el.candidats);
    el.candidats.textContent = '';
    el.candidats.appendChild(link('pk-retour', '← accueil', ''));
    el.candidats.appendChild(node('h2', 'pk-titre', 'Les candidats et leurs sources'));
    el.candidats.appendChild(node('p', 'pk-note', 'Les ' + S.candidates.length + ' personnalités proposées aux sondés dans la dernière enquête d’intentions de vote publiée (Toluna Harris Interactive, 15 au 17 décembre 2026). La liste officielle sera publiée par le Conseil constitutionnel en mars 2027.'));
    var list = node('div', 'pk-liste-cand');
    S.candidates.forEach(function (c) {
      var card = node('article', 'pk-carte');
      var head = node('header', 'pk-carte-tete');
      head.appendChild(node('span', 'pk-avatar', initials(c.name)));
      var who = node('div', 'pk-qui');
      who.appendChild(node('h3', 'pk-nom', c.name));
      who.appendChild(node('span', 'pk-parti', c.party));
      head.appendChild(who);
      card.appendChild(head);
      if (c.note) card.appendChild(node('p', 'pk-vide', c.note));
      var ul = node('ul', 'pk-docs');
      c.documents.forEach(function (d) {
        var li = node('li');
        var a = node('a', null, d.title);
        a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
        li.appendChild(a);
        li.appendChild(node('small', null, ' ' + KIND_TEXT[d.kind] + (d.published ? ', ' + formatDate(d.published) : '')));
        ul.appendChild(li);
      });
      if (!c.documents.length) ul.appendChild(node('li', null, 'Aucun texte intégré.'));
      card.appendChild(ul);
      card.appendChild(node('p', 'pk-source', c.passage_count + ' passages indexés'));
      list.appendChild(card);
    });
    el.candidats.appendChild(list);
    scrollTop();
  }

  function renderMethode() {
    var t = el.methode;
    t.textContent = '';
    [
      ['Les textes', 'Uniquement ce que les candidats ou leurs partis publient eux-mêmes : programme, site de campagne, livrets, et pour Marine Le Pen ses discours, faute de programme publié. Pas d’articles de presse ni de résumés. La page « Les candidats et leurs sources » liste chaque document.'],
      ['Les questions préparées', 'Pour chacune des ' + S.questions.length + ' questions, un modèle de langage lit chaque passage avec la question et note s’il y répond (recherche sémantique puis reclassement, calculés une fois à l’avance). Seuls comptent les passages qui nomment explicitement le sujet (par exemple « réacteur », « EPR » ou « nucléaire » pour le nucléaire) ; le modèle choisit ensuite les plus pertinents. Un candidat absent n’a pas de passage retenu sur le sujet : soit ses textes n’en parlent pas, soit l’outil l’a manqué. La recherche reste automatique : en cas de doute, ouvre ses sources.'],
      ['La recherche libre', 'Une question tapée librement est d’abord rapprochée des questions préparées. Sinon, ton navigateur cherche lui-même par mots-clés et par proximité de sens. C’est plus rapide mais moins fiable : ouvre le passage entier avant de conclure.'],
      ['Ce que l’outil ne dit pas', '« Rien sur ce sujet » ne veut pas dire « pas de position » : le candidat peut s’être exprimé ailleurs (interview, débat), ou ne pas avoir encore publié son programme. Une citation hors de son contexte peut aussi tromper : le lien vers la source est là pour ça.'],
      ['Neutralité', 'Ordre alphabétique, même nombre de citations au maximum pour chacun, mêmes questions pour tous. Aucun candidat n’est mis en avant, aucun avis n’est donné.']
    ].forEach(function (b) {
      var p = node('p');
      p.appendChild(node('strong', null, b[0] + '. '));
      p.appendChild(document.createTextNode(b[1]));
      t.appendChild(p);
    });
  }

  function erreur(e) {
    var z = el.resultats.querySelector('.pk-zone') || el.resultats;
    z.textContent = '';
    z.appendChild(node('p', 'pk-vide', 'Impossible de charger les données (' + e.message + '). Recharge la page.'));
  }
  function scrollTop() { window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' }); }

  // ---------- Router ----------
  function route() {
    var h = location.hash.slice(1);
    var params = new URLSearchParams(h.indexOf('=') >= 0 ? h : '');
    if (params.get('question') && S.byId[params.get('question')]) { renderQuestion(S.byId[params.get('question')]); el.q.value = ''; }
    else if (params.get('theme')) {
      var t = S.index.themes.filter(function (x) { return x.id === params.get('theme'); })[0];
      if (t) { show(el.theme); renderTheme(t); scrollTop(); }
      else show(el.accueil);
    }
    else if (params.get('q')) renderFree(params.get('q'), params.get('libre') === '1');
    else if (h === 'candidats') { el.q.value = ''; renderCandidats(); }
    else { show(el.accueil); el.q.value = ''; }
  }

  // ---------- Placeholder that types example questions ----------
  function animatePlaceholder() {
    var examples = ['la retraite à 60 ans', 'le prix de l’essence', 'les profs', 'taxer les riches', 'les déserts médicaux', 'l’intelligence artificielle', 'Parcoursup', 'le nucléaire'];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var i = 0, j = 0, erase = false;
    setInterval(function () {
      if (document.activeElement === el.q || el.q.value) return;
      var w = examples[i];
      j += erase ? -1 : 1;
      el.q.placeholder = 'ex. ' + w.slice(0, j) + (j < w.length ? '_' : '');
      if (!erase && j >= w.length + 12) erase = true;
      if (erase && j <= 0) { erase = false; i = (i + 1) % examples.length; }
    }, 90);
  }

  // ---------- Start ----------
  getJSON('index.json').then(function (index) {
    S.index = index;
    S.candidates = index.candidates;
    S.candidates.forEach(function (c) { S.candidateById[c.id] = c; });
    index.themes.forEach(function (t) {
      t.questions.forEach(function (q) { q.theme = t; S.questions.push(q); S.byId[q.id] = q; });
    });
    resetFiltre();
    el.etat.textContent = S.candidates.length + ' candidats · textes du ' + formatDate(index.generated_on);
    el.maj.textContent = 'Textes mis à jour le ' + formatDate(index.generated_on);
    renderAccueil();
    renderMethode();
    // Words of the texts, for the typo tolerance (100 Ko, before any search).
    var words = index.static_vectors ? getJSON('static/vocab.json').then(function (v) { addKnown(v.tokens); }).catch(function () {}) : Promise.resolve();
    words.then(route);
    animatePlaceholder();
  }).catch(function (e) {
    el.accueil.textContent = '';
    el.accueil.appendChild(node('p', 'pk-vide', 'Impossible de charger les données (' + e.message + ').'));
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
  document.addEventListener('click', function (e) {
    if (!el.form.contains(e.target)) hideSuggestions();
  });
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = el.q.value.trim();
    if (!tokenize(text).length) return;
    el.q.blur();
    var target = 'q=' + encodeURIComponent(text);
    if (location.hash.slice(1) === target) route(); else location.hash = target;
  });
})();
