/*
 * ALL-LANGUAGE-AI — trainer.js
 * "Teach Any Sign": an in-browser KNN classifier for custom 1-hand and 2-hand
 * signs in any sign language, mapped to a phrase in any spoken language.
 * Persists to localStorage; supports JSON export/import of sign packs.
 * Classic script: exposes window.ALATrainer. Depends on window.ALAGestures.
 */
(function (global) {
  'use strict';

  var G = global.ALAGestures;
  var STORAGE_KEY = 'ala_custom_signs_v1';
  var SAMPLES_PER_SIGN = 10;
  var MATCH_THRESHOLD = 0.3; // RMS distance per landmark, in palm lengths (strict)
  var K = 5;

  var signs = load();

  function uid() {
    return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function isValidSign(s) {
    if (!s || typeof s.phrase !== 'string' || !s.phrase.trim()) return false;
    if (s.hands !== 1 && s.hands !== 2) return false;
    if (!Array.isArray(s.samples) || !s.samples.length) return false;
    var len = s.hands * 63;
    return s.samples.every(function (v) {
      return Array.isArray(v) && v.length === len && v.every(function (x) { return typeof x === 'number' && isFinite(x); });
    });
  }

  function load() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : [];
      return Array.isArray(data) ? data.filter(isValidSign) : [];
    } catch (e) {
      return [];
    }
  }

  function save() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(signs));
      return true;
    } catch (e) {
      return false; // storage full or blocked (private mode); signs stay in memory
    }
  }

  function list() {
    return signs.map(function (s) {
      return { id: s.id, phrase: s.phrase, hands: s.hands, count: s.samples.length, created: s.created, bookId: s.bookId || '' };
    });
  }

  /** meta.bookId links the sign to a Sign Book entry (so Practice Mode and translations know it). */
  function add(phrase, hands, samples, meta) {
    var sign = { id: uid(), phrase: String(phrase).trim(), hands: hands, samples: samples, created: Date.now() };
    if (meta && typeof meta.bookId === 'string' && meta.bookId) sign.bookId = meta.bookId.slice(0, 40);
    if (!isValidSign(sign)) throw new Error('Invalid sign data');
    signs.push(sign);
    var stored = save();
    return { sign: sign, stored: stored };
  }

  function remove(id) {
    signs = signs.filter(function (s) { return s.id !== id; });
    save();
  }

  /** Custom signs trained for a Sign Book entry. */
  function forBook(bookId) {
    return signs.filter(function (s) { return s.bookId === bookId; }).map(function (s) { return s.id; });
  }

  function get(id) {
    for (var i = 0; i < signs.length; i++) if (signs[i].id === id) return signs[i];
    return null;
  }

  /**
   * KNN match. Only compares against signs with the same hand count.
   * Each sample is compared as-is and mirrored, so a sign taught with the
   * right hand / front camera still matches the left hand / rear camera.
   * Returns { id, text, distance } or null when nothing is close enough.
   */
  function match(hands, aspect) {
    if (!signs.length || !hands || !hands.length) return null;
    var count = Math.min(hands.length, 2);
    var v = G.vectorize(hands, aspect);
    if (!v) return null;
    var vm = G.mirrorVector(v);
    var scored = [];
    signs.forEach(function (s) {
      if (s.hands !== count) return;
      s.samples.forEach(function (sample) {
        var d = Math.min(G.vectorDistance(v, sample), G.vectorDistance(vm, sample));
        scored.push({ sign: s, d: d });
      });
    });
    if (!scored.length) return null;
    scored.sort(function (a, b) { return a.d - b.d; });
    if (scored[0].d > MATCH_THRESHOLD) return null;

    var k = Math.min(K, scored.length);
    var votes = {};
    for (var i = 0; i < k; i++) {
      if (scored[i].d > MATCH_THRESHOLD * 1.5) continue;
      var id = scored[i].sign.id;
      votes[id] = (votes[id] || 0) + 1;
    }
    var bestId = null, bestVotes = 0;
    Object.keys(votes).forEach(function (id) {
      if (votes[id] > bestVotes) { bestVotes = votes[id]; bestId = id; }
    });
    var needed = Math.ceil(k / 2);
    if (!bestId || bestVotes < needed) return null;
    var best = get(bestId);
    var bestD = Infinity;
    for (var j = 0; j < k; j++) if (scored[j].sign.id === bestId) { bestD = scored[j].d; break; }
    return { id: best.id, text: best.phrase, distance: bestD, bookId: best.bookId || '' };
  }

  function exportJSON() {
    return JSON.stringify({
      app: 'ALL-LANGUAGE-AI',
      format: 'custom-sign-pack',
      version: 1,
      exported: new Date().toISOString(),
      signs: signs
    }, null, 2);
  }

  /** Merges a sign pack into the saved signs. Returns the number of signs added. */
  function importJSON(text) {
    var data = JSON.parse(text);
    var incoming = Array.isArray(data) ? data : (data && data.signs);
    if (!Array.isArray(incoming)) throw new Error('No "signs" list found in this file');
    var added = 0;
    incoming.forEach(function (s) {
      var clean = {
        id: uid(),
        phrase: typeof s.phrase === 'string' ? s.phrase.trim().slice(0, 300) : '',
        hands: s.hands,
        samples: s.samples,
        created: typeof s.created === 'number' ? s.created : Date.now()
      };
      if (typeof s.bookId === 'string' && /^[a-z0-9_]{1,40}$/.test(s.bookId)) clean.bookId = s.bookId;
      if (isValidSign(clean)) { signs.push(clean); added++; }
    });
    if (!added) throw new Error('No valid signs in this file');
    save();
    return added;
  }

  global.ALATrainer = {
    SAMPLES_PER_SIGN: SAMPLES_PER_SIGN,
    MATCH_THRESHOLD: MATCH_THRESHOLD,
    list: list,
    add: add,
    remove: remove,
    get: get,
    forBook: forBook,
    match: match,
    exportJSON: exportJSON,
    importJSON: importJSON
  };
})(typeof window !== 'undefined' ? window : globalThis);
