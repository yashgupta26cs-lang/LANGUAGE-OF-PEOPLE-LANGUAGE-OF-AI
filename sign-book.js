/*
 * ALL-LANGUAGE-AI — sign-book.js
 * The Sign Language Book screen: chapters, smart search, filters, sign cards,
 * the detail drawer (steps, tip, listen in six languages) and the links into
 * Practice Mode and "Train this sign". Uses ALASignBook, ALAHandSVG,
 * ALAAssistant and ALAApp (from app.js). Silent UI: no click sounds.
 */
(function () {
  'use strict';

  var B = window.ALASignBook, H = window.ALAHandSVG, A = window.ALAAssistant, App = window.ALAApp;
  if (!B || !H || !App) return;

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    screen: $('screenBook'), brand: $('bookBrand'), toHome: $('bookToHome'), toApp: $('bookToApp'),
    search: $('bookSearch'), answer: $('bookAnswer'), tabs: $('chapterTabs'), filters: $('bookFilters'),
    count: $('bookCount'), chapters: $('bookChapters'),
    mCount: $('masteryCount'), mTotal: $('masteryTotal'), mBar: $('masteryBar'), mFill: $('masteryFill'),
    scrim: $('bookScrim'), drawer: $('bookDrawer'), title: $('bookDetailTitle'), close: $('btnBookClose'), detail: $('bookDetail')
  };
  if (!el.screen) return;

  var state = { chapter: 'all', filter: 'all', query: '', open: null, lastFocus: null, rendered: false };
  var TOTAL = B.ENTRIES.length;
  var LIVE_LABEL = { builtin: 'Live detectable', motion: 'Live detectable', trainable: 'Train to detect' };

  function trainedIds() {
    var map = {};
    try { (window.ALATrainer ? window.ALATrainer.list() : []).forEach(function (s) { if (s.bookId) map[s.bookId] = true; }); } catch (e) { /* ignore */ }
    return map;
  }
  function isLive(e, trained) { return e.detectable !== 'trainable' || !!trained[e.id]; }

  // ---------- Mastery ----------
  function renderMastery() {
    var learned = App.learned();
    var n = B.ENTRIES.filter(function (e) { return learned[e.id]; }).length;
    el.mCount.textContent = n;
    el.mTotal.textContent = TOTAL;
    var pct = Math.round((n / TOTAL) * 100);
    el.mBar.setAttribute('aria-valuenow', String(pct));
    el.mFill.style.transform = 'scaleX(' + (n / TOTAL) + ')';
  }

  // ---------- Chapter tabs ----------
  function renderTabs() {
    el.tabs.innerHTML = '';
    var all = [{ id: 'all', short: 'All chapters', count: TOTAL }].concat(B.CHAPTERS.map(function (c) {
      return { id: c.id, short: c.short, count: B.ENTRIES.filter(function (e) { return e.chapter === c.id; }).length };
    }));
    all.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.className = 'chapter-tab';
      b.dataset.ch = c.id;
      b.setAttribute('aria-selected', String(state.chapter === c.id));
      b.innerHTML = '<span></span><i></i>';
      b.firstChild.textContent = c.short;
      b.lastChild.textContent = c.count;
      b.addEventListener('click', function () {
        state.chapter = c.id;
        el.tabs.querySelectorAll('.chapter-tab').forEach(function (t) { t.setAttribute('aria-selected', String(t === b)); });
        render();
      });
      el.tabs.appendChild(b);
    });
  }

  // ---------- Cards ----------
  function passes(e, learned, trained) {
    if (state.chapter !== 'all' && e.chapter !== state.chapter) return false;
    switch (state.filter) {
      case 'live': return isLive(e, trained);
      case 'ASL': return e.system === 'ASL' || e.system === 'Universal';
      case 'ISL': return e.system === 'ISL';
      case 'motion': return e.signType === 'motion';
      case 'learned': return !!learned[e.id];
      default: return true;
    }
  }

  function card(e, learned, trained) {
    var li = document.createElement('li');
    li.className = 'book-card-wrap';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'book-card' + (learned[e.id] ? ' is-learned' : '');
    b.dataset.id = e.id;
    var live = isLive(e, trained);
    b.innerHTML =
      '<span class="book-card-top">' +
        '<span class="sys-badge sys-' + e.system.toLowerCase() + '"></span>' +
        '<span class="live-mark' + (live ? ' on' : '') + '" title=""><i></i><span class="live-txt"></span></span>' +
      '</span>' +
      H.render(e.svg, 'book-ill') +
      '<span class="book-word"></span>' +
      '<span class="book-cue"></span>' +
      (learned[e.id] ? '<span class="learned-mark"><svg class="ico" aria-hidden="true"><use href="#i-check"/></svg>Practised</span>' : '');
    b.querySelector('.sys-badge').textContent = e.system === 'Universal' ? 'ASL · Universal' : e.system + (e.handsRequired === 2 ? ' · 2 hands' : '');
    b.querySelector('.live-txt').textContent = trained[e.id] ? 'Trained' : LIVE_LABEL[e.detectable];
    b.querySelector('.book-word').textContent = e.word;
    b.querySelector('.book-cue').textContent = e.handshape;
    b.setAttribute('aria-label', e.word + ', ' + e.system + '. ' + (live ? 'Live detectable.' : 'Can be trained.') + (learned[e.id] ? ' Practised.' : ''));
    b.addEventListener('click', function () { openDetail(e, b); });
    li.appendChild(b);
    return li;
  }

  function render() {
    var learned = App.learned(), trained = trainedIds();
    var frag = document.createDocumentFragment();
    var shown = 0;
    var chapters = state.chapter === 'all' ? B.CHAPTERS : B.CHAPTERS.filter(function (c) { return c.id === state.chapter; });
    chapters.forEach(function (c) {
      var items = B.ENTRIES.filter(function (e) { return e.chapter === c.id && passes(e, learned, trained); });
      if (!items.length) return;
      shown += items.length;
      var sec = document.createElement('section');
      sec.className = 'book-chapter';
      sec.setAttribute('aria-labelledby', 'ch-' + c.id);
      var head = document.createElement('div');
      head.className = 'book-chapter-head';
      head.innerHTML = '<span class="ch-num"></span><div><h2></h2><p></p></div>';
      head.querySelector('.ch-num').textContent = (c.num < 10 ? '0' : '') + c.num;
      var h2 = head.querySelector('h2');
      h2.id = 'ch-' + c.id;
      h2.textContent = c.title;
      head.querySelector('p').textContent = c.intro;
      var ul = document.createElement('ul');
      ul.className = 'book-grid';
      items.forEach(function (e) { ul.appendChild(card(e, learned, trained)); });
      sec.appendChild(head);
      sec.appendChild(ul);
      frag.appendChild(sec);
    });
    el.chapters.innerHTML = '';
    if (!shown) {
      var empty = document.createElement('p');
      empty.className = 'book-empty';
      empty.textContent = state.filter === 'learned'
        ? 'No signs practised yet. Open any sign and tap "Practise live with camera".'
        : 'No signs match this filter.';
      el.chapters.appendChild(empty);
    } else {
      el.chapters.appendChild(frag);
    }
    el.count.textContent = shown === TOTAL ? 'All ' + TOTAL + ' signs' : shown + ' of ' + TOTAL + ' signs';
    renderMastery();
    state.rendered = true;
  }

  // ---------- Smart search ----------
  var LANG_NAME = { en: 'English', hi: 'Hindi', kn: 'Kannada', ta: 'Tamil', te: 'Telugu', es: 'Spanish' };
  var searchTimer = 0;
  function runSearch() {
    var q = el.search.value.trim();
    state.query = q;
    el.answer.innerHTML = '';
    if (!q || !A) { el.answer.hidden = true; return; }
    var r = A.searchBook(q);
    el.answer.hidden = false;
    if (!r.entries.length) {
      var none = document.createElement('p');
      none.className = 'answer-none';
      none.textContent = 'No sign found for “' + q + '”. Try a simpler word, like water, doctor or letter K.';
      el.answer.appendChild(none);
      return;
    }
    var top = r.top || r.entries[0];
    var lang = r.lang && top.naturalSpeech[r.lang] ? r.lang : 'en';

    var main = document.createElement('div');
    main.className = 'answer-main';
    main.innerHTML = H.render(top.svg, 'answer-ill') +
      '<div class="answer-copy"><p class="answer-kicker"></p><p class="answer-word"></p><p class="answer-say"></p><ol class="answer-steps"></ol>' +
      '<div class="btn-row answer-actions"></div></div>';
    main.querySelector('.answer-kicker').textContent = (r.top ? 'Best match' : 'Closest match') + ' · ' + (top.system === 'Universal' ? 'ASL' : top.system) + ' · ' + B.chapter(top.chapter).short;
    main.querySelector('.answer-word').textContent = top.word;
    var say = main.querySelector('.answer-say');
    say.textContent = (lang !== 'en' ? LANG_NAME[lang] + ': ' : 'Spoken: ') + top.naturalSpeech[lang];
    if (lang !== 'en') say.lang = lang;
    var ol = main.querySelector('.answer-steps');
    top.steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
    var acts = main.querySelector('.answer-actions');
    acts.appendChild(actionBtn('Listen' + (lang !== 'en' ? ' in ' + LANG_NAME[lang] : ''), 'i-speaker', 'btn btn-accent btn-sm', function (btn) { listen(top, lang, btn); }));
    acts.appendChild(actionBtn('Practise live', 'i-target', 'btn btn-ghost btn-sm', function () { App.startPractice(top); }));
    acts.appendChild(actionBtn('Open sign', 'i-arrow', 'btn btn-ghost btn-sm', function (btn) { openDetail(top, btn); }));
    el.answer.appendChild(main);

    var more = r.entries.filter(function (e) { return e !== top; }).slice(0, 6);
    if (more.length) {
      var row = document.createElement('div');
      row.className = 'answer-more';
      var lbl = document.createElement('span');
      lbl.textContent = 'Also:';
      row.appendChild(lbl);
      more.forEach(function (e) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip-btn';
        b.textContent = e.word + (e.system === 'ISL' ? ' (ISL)' : '');
        b.addEventListener('click', function () { openDetail(e, b); });
        row.appendChild(b);
      });
      el.answer.appendChild(row);
    }
  }

  function actionBtn(label, icon, cls, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#' + icon + '"/></svg><span></span>';
    b.lastChild.textContent = label;
    b.addEventListener('click', function () { fn(b); });
    return b;
  }

  function listen(entry, code, btn) {
    if (btn) btn.classList.add('is-speaking');
    App.speakRow(entry.naturalSpeech, code, {
      end: function () { if (btn) btn.classList.remove('is-speaking'); }
    });
    setTimeout(function () { if (btn) btn.classList.remove('is-speaking'); }, 9000);
  }

  // ---------- Detail drawer ----------
  function openDetail(e, from) {
    state.open = e;
    state.lastFocus = from || document.activeElement;
    var learned = App.learned(), trained = trainedIds();
    el.title.textContent = e.word;
    var d = el.detail;
    d.innerHTML = '';

    var hero = document.createElement('div');
    hero.className = 'detail-hero';
    hero.innerHTML = H.render(e.svg, 'detail-ill') + '<div class="detail-badges"></div>';
    var badges = hero.querySelector('.detail-badges');
    [
      e.system === 'Universal' ? 'ASL · Universal' : e.system,
      e.handsRequired === 2 ? 'Two hands' : 'One hand',
      e.signType === 'motion' ? 'Moving sign' : 'Still sign',
      trained[e.id] ? 'Trained by you' : LIVE_LABEL[e.detectable]
    ].forEach(function (t, i) {
      var s = document.createElement('span');
      s.className = 'detail-badge' + (i === 3 && isLive(e, trained) ? ' live' : '');
      s.textContent = t;
      badges.appendChild(s);
    });
    if (learned[e.id]) {
      var lm = document.createElement('span');
      lm.className = 'detail-badge learned';
      lm.textContent = 'Practised';
      badges.appendChild(lm);
    }
    d.appendChild(hero);

    var shape = document.createElement('p');
    shape.className = 'detail-shape';
    shape.textContent = e.handshape;
    d.appendChild(shape);

    d.appendChild(h3('How to sign it'));
    var ol = document.createElement('ol');
    ol.className = 'detail-steps';
    e.steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
    d.appendChild(ol);

    var tip = document.createElement('div');
    tip.className = 'detail-tip';
    tip.innerHTML = '<p class="tip-label">Tip</p><p class="tip-text"></p>';
    tip.querySelector('.tip-text').textContent = e.tip;
    d.appendChild(tip);
    if (e.mistake) {
      var mk = document.createElement('p');
      mk.className = 'detail-note';
      mk.textContent = 'Common mistake: ' + e.mistake;
      d.appendChild(mk);
    }
    if (e.note) {
      var nt = document.createElement('p');
      nt.className = 'detail-note';
      nt.textContent = e.note;
      d.appendChild(nt);
    }

    d.appendChild(h3('Hear it spoken'));
    var langs = document.createElement('ul');
    langs.className = 'listen-list';
    B.LANGS.forEach(function (L) {
      var text = e.naturalSpeech[L.code];
      if (!text) return;
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'listen-btn';
      b.innerHTML = '<span class="listen-lang"></span><span class="listen-text"></span><svg class="ico" aria-hidden="true"><use href="#i-speaker"/></svg>';
      b.querySelector('.listen-lang').textContent = L.name;
      var lt = b.querySelector('.listen-text');
      lt.textContent = text;
      lt.lang = L.code;
      b.setAttribute('aria-label', 'Listen in ' + L.name.replace(/^\S+\s/, '') + ': ' + text);
      b.addEventListener('click', function () { listen(e, L.code, b); });
      li.appendChild(b);
      langs.appendChild(li);
    });
    d.appendChild(langs);

    var acts = document.createElement('div');
    acts.className = 'detail-actions';
    acts.appendChild(actionBtn('Practise live with camera', 'i-target', 'btn btn-accent wide', function () { closeDetail(true); App.startPractice(e); }));
    acts.appendChild(actionBtn(trained[e.id] ? 'Train it again' : 'Train this sign into my AI', 'i-spark', 'btn btn-ghost wide', function () { closeDetail(true); App.trainFromBook(e); }));
    var how = document.createElement('p');
    how.className = 'soft-note neutral';
    how.textContent = isLive(e, trained)
      ? 'Practice checks your sign with the camera. Training captures 10 frames of your own version, so the AI recognises it the way you sign it.'
      : 'The camera can learn this one from you: training captures 10 frames of your sign. Until then, practice counts a steady 2-second hold.';
    acts.appendChild(how);
    d.appendChild(acts);

    el.scrim.hidden = false;
    el.drawer.hidden = false;
    d.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    el.close.focus();
  }
  function h3(t) { var h = document.createElement('h3'); h.className = 'detail-h'; h.textContent = t; return h; }

  function closeDetail(skipFocus) {
    if (el.drawer.hidden) return;
    el.drawer.hidden = true;
    el.scrim.hidden = true;
    document.body.style.overflow = '';
    state.open = null;
    if (!skipFocus && state.lastFocus && document.contains(state.lastFocus)) state.lastFocus.focus();
  }

  // ---------- Events ----------
  el.close.addEventListener('click', function () { closeDetail(); });
  el.scrim.addEventListener('click', function () { closeDetail(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !el.drawer.hidden) { ev.stopPropagation(); closeDetail(); }
    if (ev.key === 'Tab' && !el.drawer.hidden) {
      var f = el.drawer.querySelectorAll('button, [href], input, select, [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  }, true);

  el.filters.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-bf]');
    if (!b) return;
    state.filter = b.getAttribute('data-bf');
    el.filters.querySelectorAll('[data-bf]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    render();
  });
  el.search.addEventListener('input', function () { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 180); });
  el.search.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { clearTimeout(searchTimer); runSearch(); }
    if (ev.key === 'Escape' && el.search.value) { ev.stopPropagation(); el.search.value = ''; runSearch(); }
  });

  el.brand.addEventListener('click', function (ev) { ev.preventDefault(); App.showHome(); });
  el.toHome.addEventListener('click', function () { App.showHome(); });
  el.toApp.addEventListener('click', function () { App.launchTranslator(); });

  window.addEventListener('ala:learned', function () { if (state.rendered) render(); });
  window.addEventListener('ala:trained', function () { if (state.rendered) render(); });
  window.addEventListener('ala:screen', function (ev) {
    if (ev.detail && ev.detail.id === 'screenBook') {
      if (!state.rendered) render(); else { render(); }
      window.scrollTo(0, 0);
    } else {
      closeDetail(true);
    }
  });

  renderTabs();
  if (!el.screen.hidden) render();

  window.ALABookUI = { render: render, open: function (id) { var e = B.byId(id); if (e) openDetail(e); } };
})();
