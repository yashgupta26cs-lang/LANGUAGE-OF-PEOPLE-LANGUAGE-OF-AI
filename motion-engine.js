/*
 * ALL-LANGUAGE-AI — motion-engine.js
 * Real-time moving-sign recognition from a rolling buffer of hand landmarks.
 * Keeps the last 25 frames (~0.8 s at 30 FPS) of light features per hand:
 * palm centre, palm size, fingertip paths, finger states and palm orientation.
 * Recognises: wave, forward push (thank you), palm circle (please), fist
 * circle (sorry), two hands tapping (more), sweeping apart (finished),
 * finger wag (no), beckon (come here), fist shake (emergency), fist nod (yes),
 * and the fingerspelled letters J and Z.
 * Classic script: exposes window.ALAMotion. Depends on window.ALAGestures.
 */
(function (global) {
  'use strict';

  var G = global.ALAGestures;
  var SIZE = 25;
  var REFRACTORY_MS = 900;

  function hyp(x, y) { return Math.sqrt(x * x + y * y); }

  /** Light per-hand features for one frame (aspect-corrected image coordinates). */
  function features(h, aspect) {
    var a = aspect || 1;
    var n = G.normalize(h, a);
    var d = G.describe(n);
    var ext = [d.index, d.middle, d.ring, d.pinky].map(function (s) { return s === 'ext'; });
    var count = ext.filter(Boolean).length;
    var pose = 'other';
    if (count === 4) pose = 'open';
    else if (count === 0 && !(d.thumbExt && d.thumbDir === 'up')) pose = 'fist';
    if (ext[0] && !ext[1] && !ext[2] && !ext[3]) pose = 'pointer';
    if (ext[3] && !ext[0] && !ext[1] && !ext[2] && !d.thumbExt) pose = 'pinky';
    if (!ext[1] && !ext[2] && !ext[3] && d.index !== 'ext' && pose !== 'fist') pose = 'hook';
    return {
      cx: h[9].x * a, cy: h[9].y,
      wx: h[0].x * a, wy: h[0].y,
      ix: h[8].x * a, iy: h[8].y,
      px: h[20].x * a, py: h[20].y,
      size: hyp((h[0].x - h[9].x) * a, h[0].y - h[9].y) || 1e-6,
      pose: pose,
      indexCurl: d.curls[0],
      othersFolded: !ext[1] && !ext[2] && !ext[3],
      facing: d.palm.facing
    };
  }

  /** Counts direction reversals whose swing is at least minAmp. */
  function reversals(vals, minAmp) {
    if (vals.length < 3) return 0;
    var ext = vals[0], dir = 0, rev = 0;
    for (var i = 1; i < vals.length; i++) {
      var v = vals[i];
      if (dir === 0) {
        if (v - ext > minAmp) { dir = 1; ext = v; } else if (ext - v > minAmp) { dir = -1; ext = v; }
      } else if (dir === 1) {
        if (v > ext) ext = v; else if (ext - v > minAmp) { rev++; dir = -1; ext = v; }
      } else {
        if (v < ext) ext = v; else if (v - ext > minAmp) { rev++; dir = 1; ext = v; }
      }
    }
    return rev;
  }
  function range(vals) { return Math.max.apply(null, vals) - Math.min.apply(null, vals); }
  function share(list, test) { return list.filter(test).length / (list.length || 1); }
  function median(vals) { var s = vals.slice().sort(function (a, b) { return a - b; }); return s[Math.floor(s.length / 2)] || 1e-6; }

  /** Total signed angle swept around the path's centroid, in turns. */
  function circleTurns(xs, ys) {
    var mx = 0, my = 0;
    for (var i = 0; i < xs.length; i++) { mx += xs[i]; my += ys[i]; }
    mx /= xs.length; my /= ys.length;
    var total = 0, prev = Math.atan2(ys[0] - my, xs[0] - mx), radius = 0;
    for (var j = 1; j < xs.length; j++) {
      var ang = Math.atan2(ys[j] - my, xs[j] - mx), dA = ang - prev;
      if (dA > Math.PI) dA -= 2 * Math.PI;
      if (dA < -Math.PI) dA += 2 * Math.PI;
      total += dA;
      prev = ang;
    }
    for (var k = 0; k < xs.length; k++) radius += hyp(xs[k] - mx, ys[k] - my);
    return { turns: Math.abs(total) / (2 * Math.PI), radius: radius / xs.length };
  }

  function Engine() { this.reset(); }

  Engine.prototype.reset = function () {
    this.frames = [];
    this.blockedUntil = 0;
    this.moving = false;
    this.speed = 0;
  };

  /**
   * Adds a frame. mode: 'conv' (conversation signs) or 'spell' (J / Z).
   * Returns { id, kind: 'motion' | 'letter' } when a moving sign completes, else null.
   */
  Engine.prototype.push = function (hands, aspect, now, mode) {
    var list = (hands || []).slice(0, 2).map(function (h) { return features(h, aspect); });
    if (list.length === 2 && list[0].cx > list[1].cx) list = [list[1], list[0]];
    this.frames.push({ t: now, hands: list });
    if (this.frames.length > SIZE) this.frames.shift();
    this.updateSpeed();
    if (now < this.blockedUntil || !list.length || this.frames.length < 12) return null;
    var ev;
    if (mode === 'spell') {
      // Letters J and Z, plus a wave that means "speak the spelled word".
      ev = this.detectLetters();
      if (!ev) { var c = this.detectConversation(); if (c && c.id === 'wave') ev = c; }
    } else {
      ev = this.detectConversation();
    }
    if (ev) {
      this.frames = [];
      this.blockedUntil = now + REFRACTORY_MS;
      this.moving = false;
    }
    return ev;
  };

  /** Palm-centre speed over the last few frames, in palm lengths per second. */
  Engine.prototype.updateSpeed = function () {
    var f = this.frames, k = Math.min(6, f.length - 1);
    if (k < 2) { this.speed = 0; this.moving = false; return; }
    var a = f[f.length - 1 - k], b = f[f.length - 1];
    if (!a.hands.length || !b.hands.length) { this.speed = 0; this.moving = false; return; }
    var dt = Math.max(1, b.t - a.t) / 1000;
    var size = b.hands[0].size;
    this.speed = hyp(b.hands[0].cx - a.hands[0].cx, b.hands[0].cy - a.hands[0].cy) / size / dt;
    this.moving = this.speed > 1.4;
  };

  // Primary hand series (largest hand per frame) over the frames that have a hand.
  Engine.prototype.primary = function () {
    return this.frames.filter(function (f) { return f.hands.length; }).map(function (f) {
      return f.hands.length === 2 && f.hands[1].size > f.hands[0].size ? f.hands[1] : f.hands[0];
    });
  };

  Engine.prototype.detectConversation = function () {
    var two = this.frames.filter(function (f) { return f.hands.length === 2; });
    if (two.length >= this.frames.length * 0.75) {
      var t = this.detectTwoHands(two);
      if (t) return t;
    }
    var p = this.primary();
    if (p.length < 12) return null;
    var size = median(p.map(function (h) { return h.size; }));
    var xs = p.map(function (h) { return h.cx / size; }), ys = p.map(function (h) { return h.cy / size; });
    var open = share(p, function (h) { return h.pose === 'open'; });
    var fist = share(p, function (h) { return h.pose === 'fist'; });
    var pointer = share(p, function (h) { return h.pose === 'pointer'; });

    // Circles first: a circle also oscillates in x and y.
    if (open >= 0.7 || fist >= 0.7) {
      var c = circleTurns(xs, ys);
      if (c.turns >= 0.8 && c.radius >= 0.18 && range(xs) >= 0.35 && range(ys) >= 0.35) {
        return { id: open >= 0.7 ? 'circle_open' : 'circle_fist', kind: 'motion' };
      }
    }
    if (open >= 0.7) {
      var tx = p.map(function (h) { return (h.cx + h.ix) / 2 / size; });
      if (reversals(tx, 0.3) >= 2 && range(ys) < range(tx) * 0.9) return { id: 'wave', kind: 'motion' };
      // Forward push from the chin: palm grows (toward the camera) and/or drops, in one smooth stroke.
      var tail = p.slice(-18);
      if (tail.length >= 10) {
        var f0 = tail[0], f1 = tail[tail.length - 1];
        var grow = f1.size / f0.size;
        var dy = (f1.cy - f0.cy) / size, dx = (f1.cx - f0.cx) / size;
        var smooth = reversals(tail.map(function (h) { return h.cy / size; }), 0.25) === 0;
        if (smooth && f0.cy < 0.6 && (grow >= 1.2 || (dy >= 0.7 && Math.abs(dx) < dy * 1.2))) return { id: 'push', kind: 'motion' };
      }
    }
    if (pointer >= 0.7) {
      var ixs = p.map(function (h) { return h.ix / size; }), iys = p.map(function (h) { return h.iy / size; });
      if (reversals(ixs, 0.25) >= 2 && range(iys) < range(ixs)) return { id: 'wag', kind: 'motion' };
    }
    if (fist >= 0.7) {
      var rx = reversals(xs, 0.2), ry = reversals(ys, 0.2);
      if (rx >= 2 && range(xs) > range(ys)) return { id: 'shake_fist', kind: 'motion' };
      if (ry >= 2 && range(ys) > range(xs)) return { id: 'nod_fist', kind: 'motion' };
    }
    // Beckon: the index finger curls in and out while the other fingers stay folded and the hand stays put.
    var folded = share(p, function (h) { return h.othersFolded; });
    if (folded >= 0.85 && range(xs) < 0.6 && range(ys) < 0.6) {
      var curls = p.map(function (h) { return h.indexCurl; });
      if (reversals(curls, 55) >= 3) return { id: 'beckon', kind: 'motion' };
    }
    return null;
  };

  Engine.prototype.detectTwoHands = function (two) {
    var gaps = two.map(function (f) {
      var a = f.hands[0], b = f.hands[1];
      return hyp(a.cx - b.cx, a.cy - b.cy) / ((a.size + b.size) / 2);
    });
    if (gaps.length < 10) return null;
    // More: fingertips tapping together repeatedly.
    if (reversals(gaps, 0.35) >= 2 && Math.min.apply(null, gaps) < 1.6) return { id: 'tap', kind: 'motion' };
    // Finished: both open hands sweep apart in one stroke.
    var q = Math.max(3, Math.floor(gaps.length / 4));
    var start = gaps.slice(0, q).reduce(function (s, v) { return s + v; }, 0) / q;
    var end = gaps.slice(-q).reduce(function (s, v) { return s + v; }, 0) / q;
    var openEnd = share(two.slice(-q), function (f) { return f.hands[0].pose === 'open' && f.hands[1].pose === 'open'; });
    if (start < 1.9 && end > 3.0 && end - start > 1.2 && openEnd >= 0.6 && reversals(gaps, 0.4) === 0) return { id: 'apart', kind: 'motion' };
    return null;
  };

  Engine.prototype.detectLetters = function () {
    var p = this.primary();
    if (p.length < 12) return null;
    var size = median(p.map(function (h) { return h.size; }));
    // J: the little finger draws a hook downward.
    if (share(p, function (h) { return h.pose === 'pinky'; }) >= 0.6) {
      var px = p.map(function (h) { return h.px / size; }), py = p.map(function (h) { return h.py / size; });
      var path = 0;
      for (var i = 1; i < px.length; i++) path += hyp(px[i] - px[i - 1], py[i] - py[i - 1]);
      if (range(py) >= 0.4 && range(px) >= 0.25 && path >= 0.8 && py[py.length - 1] > py[0]) return { id: 'J', kind: 'letter' };
    }
    // Z: the index finger goes across, diagonally back, and across again while moving down.
    if (share(p, function (h) { return h.pose === 'pointer'; }) >= 0.6) {
      var ix = p.map(function (h) { return h.ix / size; }), iy = p.map(function (h) { return h.iy / size; });
      if (reversals(ix, 0.35) >= 2 && iy[iy.length - 1] - iy[0] >= 0.3 && range(ix) >= 0.6) return { id: 'Z', kind: 'letter' };
    }
    return null;
  };

  global.ALAMotion = {
    SIZE: SIZE,
    create: function () { return new Engine(); },
    _reversals: reversals,
    _circleTurns: circleTurns
  };
})(typeof window !== 'undefined' ? window : globalThis);
