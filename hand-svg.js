/*
 * ALL-LANGUAGE-AI — hand-svg.js
 * Procedural thin-line hand illustrations (no images, no emojis).
 * One drawing language for the Sign Guide, the Sign Book and smart replies:
 * 1.5px strokes, rounded caps, card-coloured fill, optional motion arrows
 * and a small head / chest marker that shows where the sign is made.
 * Classic script: exposes window.ALAHandSVG.
 *
 * Pose spec (all keys optional):
 *   f     finger string, index..pinky: e extended, c curled, h hooked/bent, p hidden (pinched into thumb)
 *   t     thumb: out | up | tuck | pinch | side | between | none
 *   s     1 = fingers spread
 *   r     rotation in degrees (whole hand)
 *   flip  1 = upside down (thumb down, P/Q style)
 *   two   pair | stack | cross | touch (two-hand layouts)
 *   f2/t2 second-hand pose for "pair"/"stack"/"cross"
 *   touch for two === 'touch': thumb | index | middle | ring | pinky | palm | edge | back
 *   m     motion arrow: wave | circle | down | up | forward | back | tap | apart | together | shake | nod | twist | j | z | arc | flick | wiggle
 *   loc   chin | mouth | forehead | temple | cheek | ear | nose | chest | throat | shoulder | head
 */
(function (global) {
  'use strict';

  var XS = [23.2, 29.4, 35.6, 41.4];
  var LENS = [19, 22, 20, 15.5];
  var SPREAD = [-10, -3, 4, 12];
  var W = 5.8;

  function n(v) { return Math.round(v * 100) / 100; }

  /** One hand in a 64-unit box, wrist at the bottom centre (~32, 62). */
  function handShape(p) {
    var f = (p.f || 'eeee'), out = '', folds = '';
    for (var i = 0; i < 4; i++) {
      var st = f.charAt(i) || 'c';
      if (st === 'p') continue;
      var a = p.s ? SPREAD[i] : 0;
      if (st === 'e') {
        var L = LENS[i];
        out += '<rect class="f" x="' + n(XS[i] - W / 2) + '" y="' + n(31 - L) + '" width="' + W + '" height="' + n(L + 8) + '" rx="' + n(W / 2) +
          '" transform="rotate(' + a + ' ' + XS[i] + ' 34)"/>';
      } else if (st === 'h') {
        // bent at the middle joint: a short upright segment and a fold forward
        var hl = LENS[i] * 0.55;
        out += '<rect class="f" x="' + n(XS[i] - W / 2) + '" y="' + n(31 - hl) + '" width="' + W + '" height="' + n(hl + 8) + '" rx="' + n(W / 2) +
          '" transform="rotate(' + a + ' ' + XS[i] + ' 34)"/>';
        out += '<path d="M' + n(XS[i] - 2.4) + ' ' + n(33.5 - hl) + 'q2.4 -3.2 4.8 0" transform="rotate(' + a + ' ' + XS[i] + ' 34)"/>';
      } else {
        out += '<rect class="f" x="' + n(XS[i] - W / 2) + '" y="25.5" width="' + W + '" height="12" rx="' + n(W / 2) + '"/>';
        folds += '<path d="M' + n(XS[i] - 2.1) + ' 36.5h4.2"/>';
      }
    }
    var t = p.t || 'tuck';
    if (t === 'out') out += '<rect class="f" x="15.4" y="30" width="6.6" height="18" rx="3.3" transform="rotate(-50 18.7 47)"/>';
    if (t === 'up') out += '<rect class="f" x="15.6" y="11" width="6.6" height="27" rx="3.3" transform="rotate(-12 18.9 37)"/>';
    if (t === 'side') out += '<rect class="f" x="15.8" y="22" width="6.2" height="20" rx="3.1" transform="rotate(-4 18.9 40)"/>';
    out += '<path class="f" d="M20 31v15c0 6.2 4.3 10 10 10h3.5c6.3 0 10.5-3.8 10.5-10.2V31"/><path d="M24.5 55.2V62M39.5 53.8V62"/>';
    out += folds;
    if (t === 'tuck') out += '<rect class="f" x="18.8" y="38.5" width="17.5" height="6.4" rx="3.2"/>';
    if (t === 'between') out += '<rect class="f" x="18.8" y="33" width="10.5" height="6.2" rx="3.1" transform="rotate(-28 20 36)"/>';
    if (t === 'pinch') out += '<circle class="f" cx="20.5" cy="26.5" r="6.2"/><path d="M20 32.7c-2.2 3.4-2.6 7.2-1.6 11"/>';
    return out;
  }

  function single(p) {
    var body = handShape(p);
    if (p.flip) body = '<g transform="rotate(180 32 35.5)">' + body + '</g>';
    if (p.r) body = '<g transform="rotate(' + p.r + ' 32 42)">' + body + '</g>';
    return body;
  }

  // Fingertip contact points on the non-dominant open hand for two-hand (ISL) letters.
  var TOUCH = {
    thumb: [17.5, 36], index: [22.4, 13.5], middle: [29.2, 10.5], ring: [35.6, 12.5], pinky: [42, 17.5],
    palm: [32, 40], edge: [44, 42], back: [32, 46]
  };

  function twoHands(p) {
    var A = { f: p.f || 'eeee', t: p.t || 'tuck', s: p.s };
    var B = { f: p.f2 || A.f, t: p.t2 || A.t, s: p.s2 !== undefined ? p.s2 : A.s };
    var one, two;
    if (p.two === 'stack') {
      one = '<g transform="translate(12 26) scale(.62)">' + handShape(A) + '</g>';
      two = '<g transform="translate(14 -2) scale(.62)">' + handShape(B) + '</g>';
      return one + two;
    }
    if (p.two === 'cross') {
      one = '<g transform="translate(4 12) scale(.66) rotate(-24 32 60)">' + handShape(A) + '</g>';
      two = '<g transform="translate(60 12) scale(-.66 .66) rotate(-24 32 60)">' + handShape(B) + '</g>';
      return one + two;
    }
    if (p.two === 'touch') {
      // Non-dominant hand open (left of the drawing), dominant hand pointing to a spot on it.
      var base = '<g transform="translate(-2 6) scale(.78)">' + handShape({ f: 'eeee', t: 'out', s: 1 }) + '</g>';
      var pt = TOUCH[p.touch] || TOUCH.palm;
      var tx = -2 + pt[0] * 0.78, ty = 6 + pt[1] * 0.78;
      var dom = '<g transform="translate(' + n(tx + 4) + ' ' + n(ty - 3) + ') rotate(-62) scale(.5) translate(-23 -12)">' +
        handShape({ f: p.f || 'eccc', t: p.t || 'tuck' }) + '</g>';
      return base + dom + '<circle class="dot" cx="' + n(tx) + '" cy="' + n(ty) + '" r="2.2"/>';
    }
    // pair: mirrored, side by side
    one = '<g transform="translate(-3 14) scale(.6)">' + handShape(A) + '</g>';
    two = '<g transform="translate(67 14) scale(-.6 .6)">' + handShape(B) + '</g>';
    return one + two;
  }

  function namaste() {
    var flat = handShape({ f: 'eeee', t: 'none' });
    return '<g transform="translate(76 2) scale(-1 1) rotate(13 32 60)">' + flat + '</g>' +
      '<g transform="translate(-12 2) rotate(13 32 60)">' + flat + '</g>';
  }

  // Motion arrows: thin strokes with a small open arrowhead.
  function head(x, y, ang) {
    var a = ang * Math.PI / 180, l = 3.2;
    var x1 = x - l * Math.cos(a - 0.55), y1 = y - l * Math.sin(a - 0.55);
    var x2 = x - l * Math.cos(a + 0.55), y2 = y - l * Math.sin(a + 0.55);
    return '<path class="mo" d="M' + n(x1) + ' ' + n(y1) + 'L' + n(x) + ' ' + n(y) + 'L' + n(x2) + ' ' + n(y2) + '"/>';
  }
  var MOTION = {
    wave: '<path class="mo" d="M12 8q20-7 40 0"/>' + head(52, 8, 20) + head(12, 8, 160),
    circle: '<path class="mo" d="M50 6a7 7 0 1 1-6.2 3.8"/>' + head(43.8, 9.8, 120),
    down: '<path class="mo" d="M54 10v18"/>' + head(54, 28, 90),
    up: '<path class="mo" d="M54 28V10"/>' + head(54, 10, -90),
    forward: '<path class="mo" d="M46 10q8 2 12 12"/>' + head(58, 22, 70),
    back: '<path class="mo" d="M58 22q-4-10-12-12"/>' + head(46, 10, 190),
    tap: '<path class="mo" d="M28 4v5M36 4v5M20 7l3 3M44 7l-3 3"/>',
    apart: '<path class="mo" d="M24 6H8M40 6h16"/>' + head(8, 6, 180) + head(56, 6, 0),
    together: '<path class="mo" d="M6 6h14M58 6H44"/>' + head(20, 6, 0) + head(44, 6, 180),
    shake: '<path class="mo" d="M10 7l4-3 4 6 4-6 4 6 4-6 4 6 4-6 4 6 4-3"/>',
    nod: '<path class="mo" d="M55 9v14"/>' + head(55, 9, -90) + head(55, 23, 90),
    twist: '<path class="mo" d="M24 7a8 4 0 1 0 16 0"/>' + head(40, 7, -80),
    j: '<path class="mo" d="M50 4v12q0 7-7 7t-6-6"/>' + head(37, 17, -110),
    z: '<path class="mo" d="M42 4h14L42 18h14"/>' + head(56, 18, 0),
    arc: '<path class="mo" d="M10 14q22-16 44 0"/>' + head(54, 14, 35),
    flick: '<path class="mo" d="M50 18l6-12"/>' + head(56, 6, -64) + '<path class="mo" d="M47 10l-3-4M53 20l4 1"/>',
    wiggle: '<path class="mo" d="M14 6q3-4 6 0t6 0 6 0 6 0 6 0 6 0"/>'
  };

  var LOC = {
    forehead: [50, 6], temple: [44, 9], nose: [50, 12], cheek: [45, 14], ear: [42, 12],
    mouth: [50, 16], chin: [50, 19.5], throat: [50, 24], head: [50, 4]
  };
  function marker(loc) {
    if (!loc) return '';
    if (loc === 'chest' || loc === 'shoulder') {
      var y = 6;
      return '<path class="body" d="M4 ' + (y + 6) + 'q6-6 16-6h24q10 0 16 6"/><circle class="dot" cx="' + (loc === 'chest' ? 32 : 52) + '" cy="' + (y + 1) + '" r="2"/>';
    }
    var p = LOC[loc] || LOC.chin;
    return '<path class="body" d="M50 1.5a6.8 8.6 0 1 1-.01 0z"/><circle class="dot" cx="' + p[0] + '" cy="' + p[1] + '" r="1.8"/>';
  }

  /** Returns an inline SVG string for a pose spec. cls adds classes. */
  function render(p, cls) {
    p = p || {};
    var body = p.namaste ? namaste() : p.two ? twoHands(p) : single(p);
    var extra = (MOTION[p.m] || '') + marker(p.loc);
    var vb = extra ? '0 0 64 66' : '6 6 52 58';
    return '<svg class="hand-ill' + (cls ? ' ' + cls : '') + '" viewBox="' + vb + '" aria-hidden="true" focusable="false">' +
      (extra ? '<g transform="translate(6 6) scale(.86)">' + body + '</g>' + extra : body) + '</svg>';
  }

  // Poses for the live translator's built-in signs (Sign Guide cards).
  var BUILTIN = {
    open_palm: { f: 'eeee', t: 'out', s: 1 },
    thumbs_up: { f: 'cccc', t: 'up' },
    thumbs_down: { f: 'cccc', t: 'up', flip: 1 },
    peace: { f: 'eecc', t: 'tuck', s: 1 },
    index_up: { f: 'eccc', t: 'tuck' },
    fist: { f: 'cccc', t: 'tuck' },
    ok: { f: 'peee', t: 'pinch', s: 1 },
    call_me: { f: 'ccce', t: 'out', s: 1 },
    ily: { f: 'ecce', t: 'out', s: 1 },
    both_open: { two: 'pair', f: 'eeee', t: 'out', s: 1 },
    namaste: { namaste: 1 },
    l_shape: { f: 'eccc', t: 'out' },
    three: { f: 'eeec', t: 'tuck', s: 1 },
    pinky_up: { f: 'ccce', t: 'tuck' },
    both_fists: { two: 'pair', f: 'cccc', t: 'tuck' },
    flat_o: { f: 'pppp', t: 'pinch' },
    c_shape: { f: 'hhhh', t: 'out' },
    flat_stop: { f: 'eeee', t: 'side' },
    pain: { two: 'pair', f: 'eccc', t: 'tuck', r: 0, m: 'together' },
    help_asl: { two: 'stack', f: 'cccc', t: 'up', f2: 'eeee', t2: 'side', m: 'up' },
    wave: { f: 'eeee', t: 'out', s: 1, m: 'wave' },
    push: { f: 'eeee', t: 'side', m: 'forward', loc: 'chin' },
    circle_open: { f: 'eeee', t: 'side', m: 'circle', loc: 'chest' },
    circle_fist: { f: 'cccc', t: 'side', m: 'circle', loc: 'chest' },
    tap: { two: 'pair', f: 'pppp', t: 'pinch', m: 'tap' },
    apart: { two: 'pair', f: 'eeee', t: 'out', s: 1, m: 'apart' },
    wag: { f: 'eccc', t: 'tuck', m: 'wave' },
    beckon: { f: 'hccc', t: 'tuck', m: 'back' },
    shake_fist: { f: 'cccc', t: 'tuck', m: 'shake' },
    nod_fist: { f: 'cccc', t: 'tuck', m: 'nod' }
  };

  function forBuiltin(id, cls) { return render(BUILTIN[id] || BUILTIN.open_palm, cls); }

  global.ALAHandSVG = { render: render, forBuiltin: forBuiltin, BUILTIN: BUILTIN };
})(typeof window !== 'undefined' ? window : globalThis);
