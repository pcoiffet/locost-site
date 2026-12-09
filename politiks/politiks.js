// Politiks: shows what each official programme says about a question.
// Data comes from the offline pipeline (politiks-comparateur):
//   data/index.json            candidates, themes, precomputed answers
//   data/passages/<id>.json    every passage of one candidate (free search)
// No server, no model, no tracking. Free search re-implements the same
// BM25 scoring as the Python pipeline, one index per candidate.
(function () {
  'use strict';

  var DATA = '/politiks/data/';
  var TOP = 3;
  var state = { index: null, passages: null, indexes: null };

  var el = {
    etat: document.getElementById('etat'),
    themes: document.getElementById('themes'),
    questions: document.getElementById('questions'),
    resultats: document.getElementById('resultats'),
    form: document.getElementById('recherche'),
    q: document.getElementById('q'),
    maj: document.getElementById('maj')
  };

  // ---------- Tokenizer: must stay identical to search.py ----------
  var STOPWORDS = new Set((
    'au aux avec ce ces cette dans de des du elle en et eux il ils je la le les ' +
    'leur leurs lui ma mais me mes moi mon ne nos notre nous on ou par pas pour ' +
    'qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous ' +
    'est sont etre ete ont avoir fait faire plus moins tout tous toute toutes ' +
    'comme ainsi dont cela afin entre sans sous vers chez aussi tres quel quelle ' +
    'quels quelles faut il y a'
  ).split(' '));
  var SHORT_KEYWORDS = new Set(['ia', 'ue']);

  function fold(text) {
    return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  }
  function stem(word) {
    return word.length > 4 && (word.slice(-1) === 's' || word.slice(-1) === 'x') ? word.slice(0, -1) : word;
  }
  function tokenize(text) {
    var words = fold(text).match(/[a-z0-9]+/g) || [];
    var out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (STOPWORDS.has(w) || (w.length < 3 && !SHORT_KEYWORDS.has(w))) continue;
      out.push(stem(w));
    }
    return out;
  }

  // ---------- BM25, one index per candidate (same as search.py) ----------
  function buildIndex(passages) {
    var counts = passages.map(function (p) {
      var c = new Map();
      tokenize(p.text).forEach(function (t) { c.set(t, (c.get(t) || 0) + 1); });
      return c;
    });
    var lengths = counts.map(function (c) { var n = 0; c.forEach(function (v) { n += v; }); return n; });
    var avg = lengths.reduce(function (a, b) { return a + b; }, 0) / (lengths.length || 1);
    var df = new Map();
    counts.forEach(function (c) { c.forEach(function (_, t) { df.set(t, (df.get(t) || 0) + 1); }); });
    return { passages: passages, counts: counts, lengths: lengths, avg: avg, df: df };
  }
  function search(ix, query, k) {
    var terms = tokenize(query), n = ix.passages.length, k1 = 1.5, b = 0.75, scored = [];
    for (var i = 0; i < n; i++) {
      var score = 0;
      for (var j = 0; j < terms.length; j++) {
        var tf = ix.counts[i].get(terms[j]) || 0;
        if (!tf) continue;
        var d = ix.df.get(terms[j]) || 0;
        var idf = Math.log(1 + (n - d + 0.5) / (d + 0.5));
        var norm = 1 - b + b * ix.lengths[i] / ix.avg;
        score += idf * tf * (k1 + 1) / (tf + k1 * norm);
      }
      if (score > 0) scored.push({ passage: ix.passages[i], score: score });
    }
    scored.sort(function (x, y) { return y.score - x.score; });
    return scored.slice(0, k).map(function (s) { return Object.assign({ score: s.score }, s.passage); });
  }

  // ---------- Data loading ----------
  function getJSON(path) {
    return fetch(DATA + path).then(function (r) {
      if (!r.ok) throw new Error(path + ' : ' + r.status);
      return r.json();
    });
  }
  function loadPassages() {
    if (state.indexes) return Promise.resolve(state.indexes);
    var ids = state.index.candidates.map(function (c) { return c.id; });
    return Promise.all(ids.map(function (id) { return getJSON('passages/' + id + '.json'); }))
      .then(function (lists) {
        state.indexes = {};
        ids.forEach(function (id, i) { state.indexes[id] = buildIndex(lists[i]); });
        return state.indexes;
      });
  }

  // ---------- Rendering (textContent only: passages are external text) ----------
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // Wrap the words that match the query terms in <mark>.
  function highlight(target, text, terms) {
    var parts = text.split(/([\p{L}\p{N}]+)/u);
    parts.forEach(function (part, i) {
      if (i % 2 === 1 && terms.has(stem(fold(part)))) target.appendChild(node('mark', null, part));
      else target.appendChild(document.createTextNode(part));
    });
  }

  function sourceOf(passage, candidate) {
    var doc = candidate.documents.filter(function (d) { return d.title === passage.document; })[0] || {};
    var span = node('span', 'pk-source');
    var a = node('a');
    a.rel = 'noopener';
    a.target = '_blank';
    if (passage.section) {
      a.href = passage.source_url;
      a.textContent = passage.section;
      span.appendChild(document.createTextNode('Source : ' + passage.document + ' › '));
    } else {
      a.href = passage.source_url + '#page=' + passage.page;
      a.textContent = 'page ' + passage.page;
      span.appendChild(document.createTextNode('Source : ' + passage.document + ', '));
    }
    span.appendChild(a);
    if (doc.published) span.appendChild(document.createTextNode(' (publié le ' + formatDate(doc.published) + ')'));
    return span;
  }

  function formatDate(iso) {
    var p = iso.split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }

  function extrait(passage, candidate, terms, hidden) {
    var fig = node('figure', 'pk-extrait replie' + (hidden ? ' pk-cache' : ''));
    var quote = node('blockquote');
    highlight(quote, passage.text, terms);
    quote.title = 'Afficher tout l’extrait';
    quote.addEventListener('click', function () { fig.classList.remove('replie'); quote.removeAttribute('title'); });
    fig.appendChild(quote);
    fig.appendChild(sourceOf(passage, candidate));
    return fig;
  }

  function carte(candidate, hits, terms) {
    var card = node('article', 'pk-carte');
    var head = node('header');
    head.appendChild(node('h3', 'pk-nom', candidate.name));
    head.appendChild(node('span', 'pk-parti', candidate.party));
    var kinds = candidate.documents.map(function (d) { return d.kind; });
    if (kinds.length && kinds.indexOf('programme') === -1) head.appendChild(node('span', 'pk-badge', 'documents partiels'));
    card.appendChild(head);

    if (!candidate.documents.length) {
      var p = node('p', 'pk-vide', 'Programme non intégré.');
      if (candidate.note) p.appendChild(node('small', null, candidate.note));
      card.appendChild(p);
      return card;
    }
    if (!hits.length) {
      var v = node('p', 'pk-vide', 'Rien trouvé dans les documents intégrés.');
      v.appendChild(node('small', null, candidate.note || 'Le programme peut en parler avec d’autres mots : consulte la source.'));
      card.appendChild(v);
      return card;
    }
    hits.forEach(function (h, i) { card.appendChild(extrait(h, candidate, terms, i > 0)); });
    if (hits.length > 1) {
      var more = node('button', 'pk-plus', '+ ' + (hits.length - 1) + ' autre' + (hits.length > 2 ? 's' : '') + ' extrait' + (hits.length > 2 ? 's' : ''));
      more.type = 'button';
      more.addEventListener('click', function () {
        card.querySelectorAll('.pk-cache').forEach(function (f) { f.classList.remove('pk-cache'); });
        more.remove();
      });
      card.appendChild(more);
    }
    return card;
  }

  function afficher(titre, sousTitre, answers, query) {
    var terms = new Set(tokenize(query));
    el.resultats.textContent = '';
    var head = node('div', 'pk-entete');
    head.appendChild(node('h2', null, titre));
    head.appendChild(node('p', null, sousTitre));
    el.resultats.appendChild(head);
    var grid = node('div', 'pk-grille');
    state.index.candidates.forEach(function (c) { grid.appendChild(carte(c, answers[c.id] || [], terms)); });
    el.resultats.appendChild(grid);
    el.resultats.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- Suggested questions ----------
  function choisirTheme(theme) {
    el.themes.querySelectorAll('.pk-onglet').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.dataset.id === theme.id));
    });
    el.questions.textContent = '';
    theme.questions.forEach(function (q) {
      var b = node('button', 'pk-question', q.text);
      b.type = 'button';
      b.dataset.id = q.id;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { poser(theme, q); });
      el.questions.appendChild(b);
    });
  }

  function poser(theme, q) {
    el.questions.querySelectorAll('.pk-question').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.id === q.id));
    });
    history.replaceState(null, '', '#question=' + q.id);
    afficher(q.text, theme.label + ' · les ' + TOP + ' extraits les plus proches, par candidat', q.answers, q.search || q.text);
  }

  // ---------- Free search ----------
  function chercher(query) {
    query = query.trim();
    if (!tokenize(query).length) return;
    history.replaceState(null, '', '#q=' + encodeURIComponent(query));
    el.resultats.textContent = '';
    el.resultats.appendChild(node('p', 'pk-charge', 'chargement des programmes'));
    loadPassages().then(function (indexes) {
      var answers = {};
      state.index.candidates.forEach(function (c) {
        answers[c.id] = indexes[c.id] && indexes[c.id].passages.length ? search(indexes[c.id], query, TOP) : [];
      });
      afficher('« ' + query + ' »', 'Recherche libre · les ' + TOP + ' extraits les plus proches, par candidat', answers, query);
    }).catch(erreur);
  }

  function erreur(e) {
    el.resultats.textContent = '';
    el.resultats.appendChild(node('p', 'pk-vide', 'Impossible de charger les données (' + e.message + ').'));
  }

  // ---------- Start ----------
  getJSON('index.json').then(function (index) {
    state.index = index;
    var couverts = index.candidates.filter(function (c) { return c.documents.length; }).length;
    el.etat.textContent = couverts + '/' + index.candidates.length + ' programmes · corpus du ' + formatDate(index.generated_on);
    el.maj.textContent = 'Corpus mis à jour le ' + formatDate(index.generated_on) + '. Sources : ' +
      index.candidates.map(function (c) { return c.name + ' (' + (c.documents.length ? c.documents.length + ' doc.' : 'aucun') + ')'; }).join(', ') + '.';

    index.themes.forEach(function (theme) {
      var b = node('button', 'pk-onglet', theme.label);
      b.type = 'button';
      b.dataset.id = theme.id;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { choisirTheme(theme); });
      el.themes.appendChild(b);
    });
    choisirTheme(index.themes[0]);

    // Shared links: #question=<id> or #q=<free text>
    var h = decodeURIComponent(location.hash.slice(1));
    if (h.indexOf('question=') === 0) {
      index.themes.forEach(function (t) {
        t.questions.forEach(function (q) { if (q.id === h.slice(9)) { choisirTheme(t); poser(t, q); } });
      });
    } else if (h.indexOf('q=') === 0) {
      el.q.value = h.slice(2);
      chercher(el.q.value);
    }
  }).catch(erreur);

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    el.q.blur();
    chercher(el.q.value);
  });
})();
