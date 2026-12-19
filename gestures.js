/*
 * ALL-LANGUAGE-AI — gestures.js
 * Hand geometry for the live translator:
 *   - wrist-relative normalized 3D landmarks
 *   - joint-angle finger curl (works when the hand is tilted)
 *   - Conversation Mode classifier (20 static 1-hand / 2-hand signs; 10 more
 *     moving signs come from motion-engine.js)
 *   - Fingerspelling Mode classifier (static ASL letters and numbers 0-9)
 *   - frame-voting smoother, hold-to-confirm stabilizer, skeleton renderer
 * Classic script: exposes window.ALAGestures.
 */
(function (global) {
  'use strict';

  var HOLD_MS = 850;       // hold a sign this long before it is confirmed
  var COOLDOWN_MS = 2000;  // same sign cannot be spoken again within this window
  var Z_WEIGHT = 0.5;      // MediaPipe z is noisier than x/y, so it counts for less
  var Z_ANGLE = 0.6;       // z weight used for joint angles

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

  // ---------------------------------------------------------------------
  // Sign lists. gloss feeds the sentence smoother; book links to the Sign Book.
  // ---------------------------------------------------------------------
  var BUILTIN = [
    { id: 'open_palm',   name: 'OPEN PALM',        hands: 1, text: 'Hello',                 gloss: 'HELLO',       how: 'All 5 fingers spread open', book: 'hello' },
    { id: 'thumbs_up',   name: 'THUMBS UP',        hands: 1, text: 'Yes',                   gloss: 'YES',         how: 'Fist with thumb pointing up', book: 'yes' },
    { id: 'thumbs_down', name: 'THUMBS DOWN',      hands: 1, text: 'No',                    gloss: 'NO',          how: 'Fist with thumb pointing down', book: 'no' },
    { id: 'peace',       name: 'PEACE / V',        hands: 1, text: 'I need water',          gloss: 'WATER',       how: 'Index + middle up, others curled', book: 'water' },
    { id: 'index_up',    name: 'INDEX FINGER UP',  hands: 1, text: 'Please wait',           gloss: 'WAIT',        how: 'Only index finger pointing up', book: 'wait' },
    { id: 'fist',        name: 'CLOSED FIST',      hands: 1, text: 'Please help me',        gloss: 'HELP',        how: 'All fingers curled, hold steady', book: 'help' },
    { id: 'ok',          name: 'OK SIGN',          hands: 1, text: 'I am okay',             gloss: 'OKAY',        how: 'Thumb + index tips pinched, 3 fingers up', book: 'okay' },
    { id: 'call_me',     name: 'CALL ME',          hands: 1, text: 'Please call someone',   gloss: 'CALL',        how: 'Thumb + pinky out, middle 3 curled', book: 'phone' },
    { id: 'ily',         name: 'I-LOVE-YOU',       hands: 1, text: 'I love you',            gloss: 'ILOVEYOU',    how: 'Thumb + index + pinky out' },
    { id: 'both_open',   name: 'BOTH HANDS OPEN',  hands: 2, text: 'Stop, please listen',   gloss: 'STOP-LISTEN', how: 'Two open palms in view' },
    { id: 'namaste',     name: 'NAMASTE',          hands: 2, text: 'Namaste',               gloss: 'NAMASTE',     how: 'Both palms pressed together, fingers up' },
    { id: 'l_shape',     name: 'L SHAPE',          hands: 1, text: 'Excuse me',             gloss: 'EXCUSE-ME',   how: 'Thumb out sideways + index up, others curled', book: 'excuse_me' },
    { id: 'three',       name: 'THREE FINGERS',    hands: 1, text: 'I am hungry',           gloss: 'HUNGRY',      how: 'Index + middle + ring up, pinky curled', book: 'hungry' },
    { id: 'pinky_up',    name: 'LITTLE FINGER UP', hands: 1, text: 'I need the washroom',   gloss: 'BATHROOM',    how: 'Only the little finger up, thumb tucked', book: 'restroom' },
    { id: 'both_fists',  name: 'BOTH FISTS',       hands: 2, text: 'I am not feeling well', gloss: 'UNWELL',      how: 'Two closed fists in view', book: 'dizzy' },
    { id: 'flat_o',      name: 'FLAT O',           hands: 1, text: 'I would like some food', gloss: 'FOOD',       how: 'All fingertips bunched onto the thumb', book: 'food' },
    { id: 'c_shape',     name: 'C HAND',           hands: 1, text: 'Please listen to me',   gloss: 'LISTEN',      how: 'Fingers and thumb curved like a C' },
    { id: 'flat_stop',   name: 'FLAT HAND',        hands: 1, text: 'Please stop',           gloss: 'STOP',        how: 'Flat hand, fingers together, palm out', book: 'stop' },
    { id: 'pain',        name: 'INDEX TO INDEX',   hands: 2, text: 'I am in pain',          gloss: 'PAIN',        how: 'Two index fingers pointing tip to tip', book: 'pain' },
    { id: 'help_asl',    name: 'HELP (ASL)',       hands: 2, text: 'Please help me',        gloss: 'HELP',        how: 'Thumbs-up fist resting on the other open palm', book: 'help' }
  ];

  // Moving signs (recognised by motion-engine.js). Listed here so guides can show them.
  var MOTION = [
    { id: 'wave',        name: 'WAVE',              hands: 1, text: 'Hello, nice to meet you', gloss: 'HELLO',     how: 'Open palm waving side to side', motion: true, book: 'hello' },
    { id: 'push',        name: 'CHIN OUTWARD',      hands: 1, text: 'Thank you very much',  gloss: 'THANK-YOU',   how: 'Flat hand moves forward and down from the chin', motion: true, book: 'thank_you' },
    { id: 'circle_open', name: 'PALM CIRCLE',       hands: 1, text: 'Please',               gloss: 'PLEASE',      how: 'Open palm moving in a small circle', motion: true, book: 'please' },
    { id: 'circle_fist', name: 'FIST CIRCLE',       hands: 1, text: 'I am sorry',           gloss: 'SORRY',       how: 'Fist moving in a small circle', motion: true, book: 'sorry' },
    { id: 'tap',         name: 'TAP TOGETHER',      hands: 2, text: 'More, please',         gloss: 'MORE',        how: 'Two hands tapping together', motion: true, book: 'more' },
    { id: 'apart',       name: 'SWEEP APART',       hands: 2, text: 'All done, thank you',  gloss: 'FINISHED',    how: 'Two open hands sweeping apart', motion: true, book: 'finished' },
    { id: 'wag',         name: 'FINGER WAG',        hands: 1, text: 'No, thank you',        gloss: 'NO',          how: 'Index finger wagging side to side', motion: true, book: 'no' },
    { id: 'beckon',      name: 'COME HERE',         hands: 1, text: 'Please come here',     gloss: 'COME',        how: 'Index finger curling toward you, twice', motion: true },
    { id: 'shake_fist',  name: 'SHAKING FIST',      hands: 1, text: 'This is an emergency', gloss: 'EMERGENCY',   how: 'Fist shaking quickly side to side', motion: true, book: 'emergency' },
    { id: 'nod_fist',    name: 'NODDING FIST',      hands: 1, text: 'Yes',                  gloss: 'YES',         how: 'Fist nodding up and down', motion: true, book: 'yes' }
  ];

  var BY_ID = {};
  BUILTIN.concat(MOTION).forEach(function (s) { BY_ID[s.id] = s; });

  // ---------------------------------------------------------------------
  // Geometry
  // ---------------------------------------------------------------------
  function dist(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  function dist2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /**
   * Wrist-relative, palm-length-scaled landmarks.
   * x is first multiplied by the frame aspect ratio (width/height) to keep geometry square.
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

  /** Bend at joint b (degrees): 0 = straight line a-b-c, 180 = folded back. */
  function bend(a, b, c) {
    var ux = b.x - a.x, uy = b.y - a.y, uz = ((b.z || 0) - (a.z || 0)) * Z_ANGLE;
    var vx = c.x - b.x, vy = c.y - b.y, vz = ((c.z || 0) - (b.z || 0)) * Z_ANGLE;
    var d = Math.sqrt(ux * ux + uy * uy + uz * uz) * Math.sqrt(vx * vx + vy * vy + vz * vz) || 1e-6;
    var cos = (ux * vx + uy * vy + uz * vz) / d;
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }

  /**
   * Finger state from joint angles, so it holds when the hand is tilted:
   * 'ext' (straight), 'curl' (folded into the palm) or 'half' (bent / hooked).
   */
  function fingerInfo(n, f) {
    var mcp = n[f[0]], pip = n[f[1]], dip = n[f[2]], tip = n[f[3]], w = n[0];
    var aM = bend(w, mcp, pip), aP = bend(mcp, pip, dip), aD = bend(pip, dip, tip);
    var curl = aP + aD;
    var tipW = dist(tip, w), pipW = dist(pip, w);
    var state;
    if (curl < 60 && aM < 55 && tipW > pipW * 1.08) state = 'ext';
    else if (curl > 125 || tipW < pipW * 0.98) state = 'curl';
    else state = 'half';
    // Distance fallback when z is unreliable: a clearly long finger is extended.
    if (state === 'half' && curl < 75 && tipW > pipW * 1.25 && dist(tip, mcp) > 0.55) state = 'ext';
    return { state: state, curl: curl, mcp: aM };
  }

  function thumbInfo(n) {
    var straight = bend(n[1], n[2], n[3]) + bend(n[2], n[3], n[4]) < 70;
    var far = dist(n[4], n[9]) > 0.7 && dist(n[4], n[5]) > 0.45 && dist(n[4], n[0]) > dist(n[3], n[0]);
    return { ext: far || (straight && dist(n[4], n[5]) > 0.55 && dist(n[4], n[13]) > 0.85) };
  }

  // Thumb orientation in image space (y grows downward).
  function thumbDirection(n) {
    var vx = n[4].x - n[2].x, vy = n[4].y - n[2].y;
    if (Math.abs(vy) < 0.45 || Math.abs(vy) < Math.abs(vx) * 1.2) return 'side';
    return vy < 0 ? 'up' : 'down';
  }

  // Angle in degrees between the thumb (2 -> 4) and the index finger (5 -> 8).
  function thumbIndexAngle(n) {
    var ax = n[4].x - n[2].x, ay = n[4].y - n[2].y, bx = n[8].x - n[5].x, by = n[8].y - n[5].y;
    var c = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1e-6);
    return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
  }

  /** Palm orientation from the cross product of wrist->index_MCP and wrist->pinky_MCP. */
  function palmOrientation(n) {
    var a = n[5], b = n[17];
    var cx = a.y * b.z - a.z * b.y, cy = a.z * b.x - a.x * b.z, cz = a.x * b.y - a.y * b.x;
    var len = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1e-6;
    var facing = Math.abs(cz) / len; // 1 = palm or back toward camera, 0 = edge-on
    return { normal: { x: cx / len, y: cy / len, z: cz / len }, facing: facing, view: facing > 0.6 ? 'facing' : facing < 0.35 ? 'sideways' : 'angled' };
  }

  function describe(n) {
    var fi = fingerInfo(n, FINGERS.index), fm = fingerInfo(n, FINGERS.middle), fr = fingerInfo(n, FINGERS.ring), fp = fingerInfo(n, FINGERS.pinky);
    var th = thumbInfo(n);
    var baseW = dist(n[5], n[17]) || 1e-6;
    return {
      index: fi.state, middle: fm.state, ring: fr.state, pinky: fp.state,
      curls: [fi.curl, fm.curl, fr.curl, fp.curl],
      mcps: [fi.mcp, fm.mcp, fr.mcp, fp.mcp],
      thumbExt: th.ext,
      thumbDir: thumbDirection(n),
      pinch: dist(n[4], n[8]) < 0.35,
      indexUp: (n[8].y - n[5].y) < -0.5 && Math.abs(n[8].y - n[5].y) > Math.abs(n[8].x - n[5].x),
      spread: dist(n[8], n[20]) / baseW,                 // ~1 together, >1.6 spread
      gapIM: dist(n[8], n[12]) / (dist(n[5], n[9]) || 1e-6), // index-middle tip gap
      palm: palmOrientation(n)
    };
  }

  function isOpenPalm(d) {
    return d.index === 'ext' && d.middle === 'ext' && d.ring === 'ext' && d.pinky === 'ext' && !d.pinch;
  }
  function tipsToThumb(n, list, max) {
    return list.every(function (i) { return dist(n[i], n[4]) < max; });
  }
  /** Flat O / O: fingertips meet the thumb tip out in front of the palm (not a fist, where they curl back in). */
  function isOShape(n, d) {
    return d.index !== 'ext' && d.middle !== 'ext' && d.ring !== 'ext' &&
      d.curls[0] < 150 && d.curls[1] < 150 && tipsToThumb(n, [8, 12], 0.45) && dist(n[16], n[4]) < 0.7 &&
      dist(n[8], n[0]) > 1.0 && dist(n[12], n[0]) > 1.0;
  }
  /** X: index hooked from a straight knuckle while the other fingers are folded at the knuckles. */
  function isHook(d) {
    return d.index !== 'ext' && d.mcps[0] < 40 && d.curls[0] > 70 &&
      d.middle !== 'ext' && d.ring !== 'ext' && d.pinky !== 'ext' && d.mcps[1] > 45 && d.mcps[2] > 45;
  }

  // ---------------------------------------------------------------------
  // Conversation Mode
  // ---------------------------------------------------------------------
  function classifyOne(n, d) {
    d = d || describe(n);
    var E = function (s) { return s === 'ext'; };
    var notE = function (s) { return s !== 'ext'; };

    if (d.pinch && E(d.middle) && E(d.ring) && E(d.pinky)) return 'ok';
    if (isOShape(n, d)) return 'flat_o';
    if (isOpenPalm(d)) return (d.spread < 1.35 && !d.thumbExt) ? 'flat_stop' : 'open_palm';
    if (d.thumbExt && E(d.index) && E(d.pinky) && notE(d.middle) && notE(d.ring)) return 'ily';
    if (d.thumbExt && E(d.pinky) && notE(d.index) && notE(d.middle) && notE(d.ring)) return 'call_me';
    if (!d.thumbExt && E(d.pinky) && notE(d.index) && notE(d.middle) && notE(d.ring)) return 'pinky_up';
    if (E(d.index) && E(d.middle) && E(d.ring) && notE(d.pinky) && !d.pinch) return 'three';
    if (d.thumbExt && d.thumbDir === 'side' && E(d.index) && d.indexUp && thumbIndexAngle(n) > 65 &&
        dist(n[4], n[5]) > 0.8 && notE(d.middle) && notE(d.ring) && notE(d.pinky)) return 'l_shape';
    if (E(d.index) && E(d.middle) && notE(d.ring) && notE(d.pinky)) return 'peace';
    if (E(d.index) && d.indexUp && notE(d.middle) && notE(d.ring) && notE(d.pinky)) return 'index_up';
    if (d.index === 'half' && d.middle === 'half' && d.ring !== 'ext' && d.pinky !== 'ext' && d.thumbExt) {
      var gap = dist(n[4], n[8]);
      if (gap > 0.35 && gap < 1.45) return 'c_shape';
    }

    var allFolded = notE(d.index) && notE(d.middle) && notE(d.ring) && notE(d.pinky);
    if (allFolded && d.thumbExt && d.thumbDir === 'up') return 'thumbs_up';
    if (allFolded && d.thumbExt && d.thumbDir === 'down') return 'thumbs_down';
    if (d.index === 'curl' && d.middle === 'curl' && d.ring === 'curl' && d.pinky === 'curl') return 'fist';
    return null;
  }

  /** Index-finger-only pointing hand (any direction). */
  function isPointer(d) {
    return d.index === 'ext' && d.middle !== 'ext' && d.ring !== 'ext' && d.pinky !== 'ext';
  }

  /** hands: array of 21-landmark arrays. Returns a sign entry or null. */
  function classify(hands, aspect) {
    if (!hands || !hands.length) return null;
    var norms = hands.map(function (h) { return normalize(h, aspect); });
    if (norms.length >= 2) {
      var d0 = describe(norms[0]), d1 = describe(norms[1]);
      var a = aspect || 1, h0 = hands[0], h1 = hands[1];
      var palm = (Math.hypot((h0[0].x - h0[9].x) * a, h0[0].y - h0[9].y) + Math.hypot((h1[0].x - h1[9].x) * a, h1[0].y - h1[9].y)) / 2 || 1e-6;
      var gapOf = function (i, j) { return Math.hypot((h0[i].x - h1[j].x) * a, h0[i].y - h1[j].y); };
      if (isOpenPalm(d0) && isOpenPalm(d1)) {
        // Palms pressed together: wrists and index tips nearly touch in the frame.
        if (gapOf(0, 0) < palm * 0.9 && gapOf(8, 8) < palm * 0.6) return BY_ID.namaste;
        return BY_ID.both_open;
      }
      var c0 = classifyOne(norms[0], d0), c1 = classifyOne(norms[1], d1);
      if (c0 === 'fist' && c1 === 'fist') return BY_ID.both_fists;
      if (isPointer(d0) && isPointer(d1) && gapOf(8, 8) < palm * 1.0) return BY_ID.pain;
      var fistUp = function (c) { return c === 'thumbs_up'; };
      var flat = function (c, d) { return c === 'open_palm' || c === 'flat_stop' || isOpenPalm(d); };
      if ((fistUp(c0) && flat(c1, d1)) || (fistUp(c1) && flat(c0, d0))) {
        if (gapOf(0, 0) < palm * 2.2) return BY_ID.help_asl;
      }
    }
    for (var i = 0; i < norms.length; i++) {
      var id = classifyOne(norms[i]);
      if (id) return BY_ID[id];
    }
    return null;
  }

  // ---------------------------------------------------------------------
  // Fingerspelling Mode (static ASL letters and numbers 0-9)
  // J and Z are traced in the air: motion-engine.js recognises those.
  // ---------------------------------------------------------------------
  function biggestHand(hands, aspect) {
    var a = aspect || 1, best = null, bestSize = -1;
    hands.forEach(function (h) {
      var s = Math.hypot((h[0].x - h[9].x) * a, h[0].y - h[9].y);
      if (s > bestSize) { bestSize = s; best = h; }
    });
    return best;
  }

  /** Where the thumb tip sits across the palm: 0 at the index knuckle, 1 at the little-finger knuckle; <0 outside the index. */
  function thumbAcross(n) {
    var ux = n[17].x - n[5].x, uy = n[17].y - n[5].y;
    var L = Math.hypot(ux, uy) || 1e-6;
    return ((n[4].x - n[5].x) * ux + (n[4].y - n[5].y) * uy) / (L * L);
  }

  function spellLetter(n, d) {
    var E = function (s) { return s === 'ext'; };
    var notE = function (s) { return s !== 'ext'; };
    var ext = [d.index, d.middle, d.ring, d.pinky].map(E);
    var countExt = ext.filter(Boolean).length;
    var horiz = function (a, b) { return Math.abs(n[b].x - n[a].x) > Math.abs(n[b].y - n[a].y) * 1.2; };
    var down = function (a, b) { return n[b].y - n[a].y > 0.35 && Math.abs(n[b].y - n[a].y) > Math.abs(n[b].x - n[a].x); };

    // Thumb touches index, three fingers up: F
    if (d.pinch && E(d.middle) && E(d.ring) && E(d.pinky)) return 'F';
    // All fingertips round onto the thumb: O
    if (countExt === 0 && isOShape(n, d)) return 'O';
    // Thumb down fist is the delete gesture in spelling mode.
    if (countExt === 0 && d.thumbExt && d.thumbDir === 'down') return 'DEL';
    if (countExt === 4) {
      if (d.spread > 1.45 && d.thumbExt) return 'SPACE';   // open 5-hand = space
      return 'B';
    }
    if (d.thumbExt && E(d.index) && E(d.pinky) && notE(d.middle) && notE(d.ring)) return null; // I-love-you, not a letter
    if (E(d.pinky) && countExt === 1) return d.thumbExt ? 'Y' : 'I';
    if (E(d.index) && E(d.middle) && E(d.ring) && !E(d.pinky)) return 'W';
    if (E(d.index) && E(d.middle) && countExt === 2) {
      if (dist(n[4], n[10]) < 0.42 || dist(n[4], n[11]) < 0.42) return down(5, 8) || down(9, 12) ? 'P' : 'K';
      if (horiz(5, 8)) return 'H';
      var crossed = (n[8].x - n[12].x) * (n[5].x - n[9].x) < 0 && d.gapIM < 1.1;
      if (crossed) return 'R';
      return d.gapIM < 1.35 ? 'U' : 'V';
    }
    if (E(d.index) && countExt === 1) {
      if (down(5, 8)) return 'Q';
      if (horiz(5, 8)) return 'G';
      if (d.thumbExt && d.thumbDir === 'side' && thumbIndexAngle(n) > 60 && dist(n[4], n[5]) > 0.75) return 'L';
      return 'D';
    }
    if (isHook(d)) return 'X';
    if (countExt === 0 && d.index === 'half' && d.middle === 'half' && d.thumbExt) {
      var g = dist(n[4], n[8]);
      if (g > 0.4 && g < 1.45) return 'C';
    }
    if (countExt === 0) {
      // Fist family: A S T M N E, told apart by where the thumb sits.
      if (tipsToThumb(n, [8, 12], 0.5) && d.curls[0] < 175 && dist(n[8], n[0]) > dist(n[6], n[0]) * 0.92) return 'E';
      var across = thumbAcross(n);
      if (across < -0.08 || (d.thumbExt && d.thumbDir === 'up')) return 'A';
      if (across < 0.28) return 'T';
      if (across < 0.62) return dist(n[4], n[10]) < 0.5 ? 'S' : 'N';
      return 'M';
    }
    return null;
  }

  function spellNumber(n, d) {
    var E = function (s) { return s === 'ext'; };
    var ext = [d.index, d.middle, d.ring, d.pinky].map(E);
    var countExt = ext.filter(Boolean).length;
    var touch = function (i) { return dist(n[4], n[i]) < 0.42; };
    if (countExt === 0 && isOShape(n, d)) return '0';
    if (countExt === 0 && d.thumbExt && d.thumbDir === 'down') return 'DEL';
    if (countExt === 4) return d.thumbExt && d.spread > 1.3 ? '5' : '4';
    if (countExt === 3) {
      if (!ext[3] && touch(20)) return '6';
      if (!ext[2] && touch(16)) return '7';
      if (!ext[1] && touch(12)) return '8';
      if (!ext[0] && touch(8)) return '9';
      if (!ext[3]) return '6';
    }
    if (countExt === 2 && ext[0] && ext[1]) return d.thumbExt ? '3' : '2';
    if (countExt === 1 && ext[0]) return '1';
    return null;
  }

  /**
   * Fingerspelling classifier. numbers=true reads 0-9 instead of letters.
   * Returns 'A'..'Z' (static letters), '0'..'9', 'SPACE', 'DEL' or null.
   */
  function classifySpell(hands, aspect, numbers) {
    if (!hands || !hands.length) return null;
    var n = normalize(biggestHand(hands, aspect), aspect);
    var d = describe(n);
    return numbers ? spellNumber(n, d) : spellLetter(n, d);
  }

  // ---------------------------------------------------------------------
  // Custom-sign feature vectors (trainer.js)
  // ---------------------------------------------------------------------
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

  // ---------------------------------------------------------------------
  // Frame voting: majority over the last N frames, with hysteresis, so one
  // jittery frame never resets the hold bar or fires a wrong word.
  // ---------------------------------------------------------------------
  function VoteSmoother(size, enter, stay) {
    this.size = size || 8;
    this.enter = enter || 5;  // votes a new id needs to take over
    this.stay = stay || 3;    // votes the current id needs to stay
    this.reset();
  }
  VoteSmoother.prototype.reset = function () { this.buf = []; this.current = null; };
  VoteSmoother.prototype.push = function (id) {
    this.buf.push(id || null);
    if (this.buf.length > this.size) this.buf.shift();
    var counts = {}, bestId = null, best = 0;
    for (var i = 0; i < this.buf.length; i++) {
      var k = this.buf[i];
      if (k === null) continue;
      counts[k] = (counts[k] || 0) + 1;
      if (counts[k] > best) { best = counts[k]; bestId = k; }
    }
    if (this.current && (counts[this.current] || 0) >= this.stay) {
      if (bestId !== this.current && best >= this.enter) this.current = bestId;
    } else {
      this.current = bestId && best >= this.enter ? bestId : null;
    }
    return this.current;
  };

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
  /** Pause the hold timer (for example while the hand is moving) without losing the current sign. */
  Stabilizer.prototype.hold = function (now) {
    if (this.currentId && !this.locked) this.since = Math.min(now, this.since + 34);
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
      ctx.fillStyle = color || '#F7F0E6';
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
    MOTION: MOTION,
    CONVERSATION: BUILTIN.concat(MOTION),
    CONNECTIONS: CONNECTIONS,
    byId: function (id) { return BY_ID[id] || null; },
    normalize: normalize,
    describe: describe,
    palmOrientation: palmOrientation,
    classify: classify,
    classifyOne: function (n) { return classifyOne(n); },
    classifySpell: classifySpell,
    vectorize: vectorize,
    mirrorVector: mirrorVector,
    vectorDistance: vectorDistance,
    VoteSmoother: VoteSmoother,
    Stabilizer: Stabilizer,
    drawHands: drawHands
  };
})(typeof window !== 'undefined' ? window : globalThis);
