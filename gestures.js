/*
 * ALL-LANGUAGE-AI — gestures.js
 * Wrist-relative normalized 3D landmark math, the built-in 15-sign classifier,
 * the hold-to-confirm stabilizer and the hand skeleton renderer.
 * Classic script: exposes window.ALAGestures.
 */
(function (global) {
  'use strict';

  var HOLD_MS = 850;       // hold a sign this long before it is confirmed
  var COOLDOWN_MS = 2000;  // same sign cannot be spoken again within this window
  var Z_WEIGHT = 0.5;      // MediaPipe z is noisier than x/y, so it counts for less

  // 21-point hand skeleton (MediaPipe hand topology).
  var CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  var FINGERS = {
    index: [5, 6, 7, 8],
    middle: [9, 10, 11, 12],
    ring: [13, 14, 15, 16],
    pinky: [17, 18, 19, 20]
  };

  var BUILTIN = [
    { id: 'open_palm',   name: 'OPEN PALM',        hands: 1, text: 'Hello',               how: 'All 5 fingers spread open' },
    { id: 'thumbs_up',   name: 'THUMBS UP',        hands: 1, text: 'Yes',                 how: 'Fist with thumb pointing up' },
    { id: 'thumbs_down', name: 'THUMBS DOWN',      hands: 1, text: 'No',                  how: 'Fist with thumb pointing down' },
    { id: 'peace',       name: 'PEACE / V',        hands: 1, text: 'I need water',        how: 'Index + middle up, others curled' },
    { id: 'index_up',    name: 'INDEX FINGER UP',  hands: 1, text: 'Please wait',         how: 'Only index finger pointing up' },
    { id: 'fist',        name: 'CLOSED FIST',      hands: 1, text: 'Please help me',      how: 'All fingers curled, hold steady' },
    { id: 'ok',          name: 'OK SIGN',          hands: 1, text: 'I am okay',           how: 'Thumb + index tips pinched, 3 fingers up' },
    { id: 'call_me',     name: 'CALL ME',          hands: 1, text: 'Please call someone', how: 'Thumb + pinky out, middle 3 curled' },
    { id: 'ily',         name: 'I-LOVE-YOU',       hands: 1, text: 'Thank you',           how: 'Thumb + index + pinky out' },
    { id: 'both_open',   name: 'BOTH HANDS OPEN',  hands: 2, text: 'Stop, please listen', how: 'Two open palms in view' },
    { id: 'namaste',     name: 'NAMASTE',          hands: 2, text: 'Namaste',             how: 'Both palms pressed together, fingers up' },
    { id: 'l_shape',     name: 'L SHAPE',          hands: 1, text: 'Excuse me',           how: 'Thumb out sideways + index up, others curled' },
    { id: 'three',       name: 'THREE FINGERS',    hands: 1, text: 'I am hungry',         how: 'Index + middle + ring up, pinky curled' },
    { id: 'pinky_up',    name: 'LITTLE FINGER UP', hands: 1, text: 'I need the washroom', how: 'Only the little finger up, thumb tucked' },
    { id: 'both_fists',  name: 'BOTH FISTS',       hands: 2, text: 'I am not feeling well', how: 'Two closed fists in view' }
  ];
  var BY_ID = {};
  BUILTIN.forEach(function (s) { BY_ID[s.id] = s; });

  function dist(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Wrist-relative, palm-length-scaled landmarks.
   * MediaPipe x/y are fractions of frame width/height, so x is first multiplied
   * by the frame aspect ratio (width/height) to keep geometry square.
   * Result: landmark 0 at origin, |0 -> 9| == 1. y still points down (image space).
   */
  function normalize(lm, aspect) {
    var a = aspect || 1;
    var pts = lm.map(function (p) { return { x: p.x * a, y: p.y, z: (p.z || 0) * a }; });
    var w = pts[0];
    var scale = dist(w, pts[9]) || 1e-6;
    return pts.map(function (p) {
      return { x: (p.x - w.x) / scale, y: (p.y - w.y) / scale, z: (p.z - w.z) / scale };
    });
  }

  // 'ext' (straight), 'curl' (folded into palm) or 'half' (ambiguous).
  function fingerState(n, f) {
    var m = n[f[0]], p = n[f[1]], t = n[f[3]], w = n[0];
    var tipW = dist(t, w), pipW = dist(p, w);
    if (tipW > pipW * 1.12 && dist(t, m) > 0.45) return 'ext';
    if (tipW < pipW * 1.02) return 'curl';
    return 'half';
  }

  function thumbExtended(n) {
    return dist(n[4], n[9]) > 0.7 && dist(n[4], n[5]) > 0.45 && dist(n[4], n[0]) > dist(n[3], n[0]);
  }

  // Thumb orientation in image space (y grows downward).
  function thumbDirection(n) {
    var vx = n[4].x - n[2].x, vy = n[4].y - n[2].y;
    if (Math.abs(vy) < 0.45 || Math.abs(vy) < Math.abs(vx) * 1.2) return 'side';
    return vy < 0 ? 'up' : 'down';
  }

  function describe(n) {
    return {
      index: fingerState(n, FINGERS.index),
      middle: fingerState(n, FINGERS.middle),
      ring: fingerState(n, FINGERS.ring),
      pinky: fingerState(n, FINGERS.pinky),
      thumbExt: thumbExtended(n),
      thumbDir: thumbDirection(n),
      pinch: dist(n[4], n[8]) < 0.35,
      indexUp: (n[8].y - n[5].y) < -0.5 && Math.abs(n[8].y - n[5].y) > Math.abs(n[8].x - n[5].x)
    };
  }

  // Angle in degrees between the thumb (2 -> 4) and the index finger (5 -> 8).
  function thumbIndexAngle(n) {
    var ax = n[4].x - n[2].x, ay = n[4].y - n[2].y, bx = n[8].x - n[5].x, by = n[8].y - n[5].y;
    var c = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1e-6);
    return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
  }

  function isOpenPalm(d) {
    return d.index === 'ext' && d.middle === 'ext' && d.ring === 'ext' && d.pinky === 'ext' && !d.pinch;
  }

  function classifyOne(n) {
    var d = describe(n);
    var E = function (s) { return s === 'ext'; };
    var notE = function (s) { return s !== 'ext'; };

    if (d.pinch && E(d.middle) && E(d.ring) && E(d.pinky)) return 'ok';
    if (isOpenPalm(d)) return 'open_palm';
    if (d.thumbExt && E(d.index) && E(d.pinky) && notE(d.middle) && notE(d.ring)) return 'ily';
    if (d.thumbExt && E(d.pinky) && notE(d.index) && notE(d.middle) && notE(d.ring)) return 'call_me';
    if (!d.thumbExt && E(d.pinky) && notE(d.index) && notE(d.middle) && notE(d.ring)) return 'pinky_up';
    if (E(d.index) && E(d.middle) && E(d.ring) && notE(d.pinky) && !d.pinch) return 'three';
    if (d.thumbExt && d.thumbDir === 'side' && E(d.index) && d.indexUp && thumbIndexAngle(n) > 65 &&
        dist(n[4], n[5]) > 0.8 && notE(d.middle) && notE(d.ring) && notE(d.pinky)) return 'l_shape';
    if (E(d.index) && E(d.middle) && notE(d.ring) && notE(d.pinky)) return 'peace';
    if (E(d.index) && d.indexUp && notE(d.middle) && notE(d.ring) && notE(d.pinky)) return 'index_up';

    var allFolded = notE(d.index) && notE(d.middle) && notE(d.ring) && notE(d.pinky);
    if (allFolded && d.thumbExt && d.thumbDir === 'up') return 'thumbs_up';
    if (allFolded && d.thumbExt && d.thumbDir === 'down') return 'thumbs_down';
    if (d.index === 'curl' && d.middle === 'curl' && d.ring === 'curl' && d.pinky === 'curl') return 'fist';
    return null;
  }

  /** hands: array of 21-landmark arrays. Returns a BUILTIN entry or null. */
  function classify(hands, aspect) {
    if (!hands || !hands.length) return null;
    var norms = hands.map(function (h) { return normalize(h, aspect); });
    if (norms.length >= 2) {
      var d0 = describe(norms[0]), d1 = describe(norms[1]);
      if (isOpenPalm(d0) && isOpenPalm(d1)) {
        // Palms pressed together: wrists and index tips nearly touch in the frame.
        var a = aspect || 1, h0 = hands[0], h1 = hands[1];
        var wristGap = Math.hypot((h0[0].x - h1[0].x) * a, h0[0].y - h1[0].y);
        var tipGap = Math.hypot((h0[8].x - h1[8].x) * a, h0[8].y - h1[8].y);
        var palm = Math.hypot((h0[0].x - h0[9].x) * a, h0[0].y - h0[9].y) || 1e-6;
        if (wristGap < palm * 0.9 && tipGap < palm * 0.6) return BY_ID.namaste;
        return BY_ID.both_open;
      }
      if (classifyOne(norms[0]) === 'fist' && classifyOne(norms[1]) === 'fist') return BY_ID.both_fists;
    }
    for (var i = 0; i < norms.length; i++) {
      var id = classifyOne(norms[i]);
      if (id) return BY_ID[id];
    }
    return null;
  }

  function flatten(n) {
    var out = [];
    for (var i = 0; i < n.length; i++) out.push(n[i].x, n[i].y, n[i].z * Z_WEIGHT);
    return out;
  }

  /**
   * Feature vector for the custom-sign KNN: 63 values for 1 hand, 126 for 2.
   * Two hands are ordered by wrist position in the raw frame so the order is stable.
   */
  function vectorize(hands, aspect) {
    if (!hands || !hands.length) return null;
    var list = hands.slice(0, 2);
    if (list.length === 2 && list[0][0].x > list[1][0].x) list = [list[1], list[0]];
    var v = [];
    list.forEach(function (h) { v = v.concat(flatten(normalize(h, aspect))); });
    return v;
  }

  /** Mirror a feature vector (left hand <-> right hand, front <-> rear camera). */
  function mirrorVector(v) {
    var per = 63, hands = v.length / per, out = [];
    for (var h = hands - 1; h >= 0; h--) {           // swap hand order for 2-hand vectors
      for (var i = 0; i < per; i += 3) {
        var k = h * per + i;
        out.push(-v[k], v[k + 1], v[k + 2]);
      }
    }
    return out;
  }

  /** Root-mean-square distance per landmark between two equal-length vectors. */
  function vectorDistance(a, b) {
    if (!a || !b || a.length !== b.length) return Infinity;
    var s = 0;
    for (var i = 0; i < a.length; i++) { var d = a[i] - b[i]; s += d * d; }
    return Math.sqrt(s / (a.length / 3));
  }

  /**
   * Hold-to-confirm stabilizer.
   * update(id, now) -> { status: 'none'|'holding'|'confirmed', progress: 0..1, fired: bool }
   */
  function Stabilizer(holdMs, cooldownMs) {
    this.holdMs = holdMs || HOLD_MS;
    this.cooldownMs = cooldownMs || COOLDOWN_MS;
    this.reset();
    this.lastFiredId = null;
    this.lastFiredAt = -Infinity;
  }
  Stabilizer.prototype.reset = function () {
    this.currentId = null;
    this.since = 0;
    this.locked = false;
  };
  Stabilizer.prototype.update = function (id, now) {
    if (!id) { this.reset(); return { status: 'none', progress: 0, fired: false }; }
    if (id !== this.currentId) { this.currentId = id; this.since = now; this.locked = false; }
    var progress = Math.min(1, (now - this.since) / this.holdMs);
    if (this.locked) return { status: 'confirmed', progress: 1, fired: false };
    if (progress < 1) return { status: 'holding', progress: progress, fired: false };
    this.locked = true;
    var inCooldown = id === this.lastFiredId && (now - this.lastFiredAt) < this.cooldownMs;
    if (inCooldown) return { status: 'confirmed', progress: 1, fired: false };
    this.lastFiredId = id;
    this.lastFiredAt = now;
    return { status: 'confirmed', progress: 1, fired: true };
  };

  /** Draw all hands on a canvas whose pixel size equals the video frame size. */
  function drawHands(ctx, hands, w, h, color) {
    ctx.clearRect(0, 0, w, h);
    if (!hands || !hands.length) return;
    var lw = Math.max(1.5, Math.min(w, h) / 240);
    var r = Math.max(2.5, lw * 1.7);
    hands.forEach(function (lm) {
      ctx.strokeStyle = 'rgba(246, 243, 238, 0.82)';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      CONNECTIONS.forEach(function (c) {
        ctx.moveTo(lm[c[0]].x * w, lm[c[0]].y * h);
        ctx.lineTo(lm[c[1]].x * w, lm[c[1]].y * h);
      });
      ctx.stroke();
      ctx.fillStyle = color || '#E9DFC9';
      ctx.beginPath();
      lm.forEach(function (p) {
        ctx.moveTo(p.x * w + r, p.y * h);
        ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
      });
      ctx.fill();
    });
  }

  global.ALAGestures = {
    HOLD_MS: HOLD_MS,
    COOLDOWN_MS: COOLDOWN_MS,
    BUILTIN: BUILTIN,
    CONNECTIONS: CONNECTIONS,
    normalize: normalize,
    classify: classify,
    vectorize: vectorize,
    mirrorVector: mirrorVector,
    vectorDistance: vectorDistance,
    Stabilizer: Stabilizer,
    drawHands: drawHands
  };
})(typeof window !== 'undefined' ? window : globalThis);
