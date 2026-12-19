/*
 * ALL-LANGUAGE-AI — home.js
 * Home-page motion only: rotating multilingual headline word, the animated
 * hand-tracking preview in the hero, count-up facts and the header theme.
 * Purely decorative; the translator never depends on this file.
 */
(function () {
  'use strict';

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var home = document.getElementById('screenHome');
  function homeVisible() { return home && !home.hidden && document.visibilityState === 'visible'; }

  // ---------------------------------------------------------------
  // Rotating headline word: voice / आवाज़ / ಧ್ವನಿ / குரல் / voz / voix
  // ---------------------------------------------------------------
  (function rotator() {
    var root = document.getElementById('rotator');
    if (!root || reduceMotion) return;
    var words = root.querySelectorAll('.rot-word');
    var i = 0;
    setInterval(function () {
      if (!homeVisible()) return;
      var cur = words[i];
      i = (i + 1) % words.length;
      var next = words[i];
      cur.classList.remove('is-on');
      cur.classList.add('is-out');
      next.classList.remove('is-out');
      next.classList.add('is-on');
      setTimeout(function () { cur.classList.remove('is-out'); }, 820);
    }, 2400);
  })();

  // ---------------------------------------------------------------
  // Header: transparent over the dark hero, cream or night once scrolled
  // ---------------------------------------------------------------
  (function header() {
    var h = document.getElementById('siteHeader');
    if (!h) return;
    var dark = document.querySelectorAll('.hero, .facts, .final, .site-footer');
    var ticking = false;
    function update() {
      ticking = false;
      var mid = h.offsetHeight / 2, overDark = false;
      for (var k = 0; k < dark.length; k++) {
        var r = dark[k].getBoundingClientRect();
        if (r.top <= mid && r.bottom >= mid) { overDark = true; break; }
      }
      h.classList.toggle('scrolled', window.scrollY > 8);
      h.classList.toggle('on-dark', overDark);
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  // ---------------------------------------------------------------
  // Count-up numbers in the facts band
  // ---------------------------------------------------------------
  (function counters() {
    var nodes = document.querySelectorAll('.count-up');
    if (!nodes.length || reduceMotion || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var n = en.target, to = parseFloat(n.getAttribute('data-to')), suf = n.getAttribute('data-suffix') || '';
        var t0 = performance.now(), dur = 1400;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
          n.textContent = Math.round(to * e) + suf;
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.6 });
    nodes.forEach(function (n) { n.textContent = '0' + (n.getAttribute('data-suffix') || ''); io.observe(n); });
  })();

  // ---------------------------------------------------------------
  // Hero demo: a 21-point hand skeleton signing, like the live tracker
  // ---------------------------------------------------------------
  (function demo() {
    var canvas = document.getElementById('demoCanvas');
    var phraseEl = document.getElementById('demoPhrase');
    var holdEl = document.getElementById('demoHold');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var W = 560, H = 460;

    // Pose: curl per finger (index, middle, ring, pinky), spread (deg), thumb {a: angle from up, c: curl}, rot (deg)
    var followState = { x: 0, y: 0 };
    var POSES = [
      { text: 'Hello',               f: [0, 0, 0, 0],          s: [-14, -4, 6, 16], t: { a: -58, c: 0 },   rot: 0 },
      { text: 'I need water',        f: [0, 0, 1, 1],          s: [-12, 8, 0, 0],   t: { a: 30, c: .55 },  rot: 0 },
      { text: 'Yes',                 f: [1, 1, 1, 1],          s: [0, 0, 0, 0],     t: { a: -8, c: 0 },    rot: 0 },
      { text: 'Thank you',           f: [0, 1, 1, 0],          s: [-10, 0, 0, 14],  t: { a: -62, c: 0 },   rot: 0 },
      { text: 'I am okay',           f: [.62, 0, 0, 0],        s: [-4, -2, 6, 14],  t: { a: 22, c: .35 },  rot: 0 },
      { text: 'Please wait',         f: [0, 1, 1, 1],          s: [0, 0, 0, 0],     t: { a: 34, c: .55 },  rot: 0 },
      { text: 'Please call someone', f: [1, 1, 1, 0],          s: [0, 0, 0, 22],    t: { a: -70, c: 0 },   rot: -8 },
      { text: 'I am hungry',         f: [0, 0, 0, 1],          s: [-10, -2, 8, 0],  t: { a: 32, c: .55 },  rot: 0 }
    ];
    var BASES = [[236, 258], [270, 248], [303, 255], [332, 274]];
    var LENS = [[64, 40, 32], [70, 45, 34], [64, 41, 32], [50, 33, 28]];
    var WRIST = [284, 396];
    var THUMB_BASE = [246, 360], THUMB_L = [42, 38, 32];

    function landmarks(p, time) {
      var pts = new Array(21);
      pts[0] = WRIST.slice();
      // thumb (1..4)
      var a = p.t.a * Math.PI / 180, c = p.t.c;
      var x = THUMB_BASE[0], y = THUMB_BASE[1];
      pts[1] = [x, y];
      var ang = a;
      for (var k = 0; k < 3; k++) {
        ang += c * (k === 0 ? 0.5 : 0.75); // curl swings the thumb across the palm
        x += Math.sin(ang) * THUMB_L[k];
        y -= Math.cos(ang) * THUMB_L[k];
        pts[2 + k] = [x, y];
      }
      // fingers
      for (var f = 0; f < 4; f++) {
        var b = BASES[f], cf = p.f[f], dir = p.s[f] * Math.PI / 180;
        var idx = 5 + f * 4;
        pts[idx] = [b[0], b[1]];
        var bend = 0, fx = b[0], fy = b[1];
        var joints = [70, 100, 80];
        for (var j = 0; j < 3; j++) {
          bend += cf * joints[j] * Math.PI / 180;
          var L = LENS[f][j] * Math.cos(bend);
          fx += Math.sin(dir) * L;
          fy -= Math.cos(dir) * L;
          pts[idx + 1 + j] = [fx, fy];
        }
      }
      // gentle "alive" sway
      var sway = reduceMotion ? 0 : Math.sin(time / 900) * 0.025 + (p.rot || 0) * Math.PI / 180 + followState.x * 0.42;
      var bob = reduceMotion ? 0 : Math.sin(time / 1300) * 4 + followState.y * 26;
      var cx = 282, cy = 330, cs = Math.cos(sway), sn = Math.sin(sway);
      for (var i = 0; i < 21; i++) {
        var dx = pts[i][0] - cx, dy = pts[i][1] - cy;
        pts[i] = [cx + dx * cs - dy * sn + followState.x * 40, cy + dx * sn + dy * cs + bob];
      }
      return pts;
    }

    function lerpPose(A, B, t) {
      var m = function (u, v) { return u + (v - u) * t; };
      return {
        f: A.f.map(function (v, i) { return m(v, B.f[i]); }),
        s: A.s.map(function (v, i) { return m(v, B.s[i]); }),
        t: { a: m(A.t.a, B.t.a), c: m(A.t.c, B.t.c) },
        rot: m(A.rot || 0, B.rot || 0)
      };
    }
    var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

    var CONN = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

    function draw(pts, confirm, label) {
      ctx.clearRect(0, 0, W, H);
      // palm fill
      ctx.beginPath();
      [0, 1, 5, 9, 13, 17].forEach(function (i, n) { var q = pts[i]; if (n) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.closePath();
      ctx.fillStyle = 'rgba(185, 176, 255, 0.06)';
      ctx.fill();
      // bones
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = confirm > 0 ? 'rgba(255, 182, 39,' + (0.55 + confirm * 0.35) + ')' : 'rgba(185, 176, 255, 0.75)';
      ctx.beginPath();
      CONN.forEach(function (c) { ctx.moveTo(pts[c[0]][0], pts[c[0]][1]); ctx.lineTo(pts[c[1]][0], pts[c[1]][1]); });
      ctx.stroke();
      // joints
      for (var i = 0; i < 21; i++) {
        var tip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], tip ? 4.2 : 3, 0, Math.PI * 2);
        ctx.fillStyle = tip ? '#FFB627' : '#F7F0E6';
        if (tip) { ctx.shadowColor = 'rgba(255, 182, 39, 0.9)'; ctx.shadowBlur = 12; }
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      // detection box
      var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      pts.forEach(function (q) { minX = Math.min(minX, q[0]); minY = Math.min(minY, q[1]); maxX = Math.max(maxX, q[0]); maxY = Math.max(maxY, q[1]); });
      minX -= 22; minY -= 22; maxX += 22; maxY += 14;
      var col = confirm > 0 ? 'rgba(255, 182, 39, 0.9)' : 'rgba(247, 240, 230, 0.35)';
      ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      var k = 14;
      ctx.beginPath();
      ctx.moveTo(minX, minY + k); ctx.lineTo(minX, minY); ctx.lineTo(minX + k, minY);
      ctx.moveTo(maxX - k, minY); ctx.lineTo(maxX, minY); ctx.lineTo(maxX, minY + k);
      ctx.moveTo(maxX, maxY - k); ctx.lineTo(maxX, maxY); ctx.lineTo(maxX - k, maxY);
      ctx.moveTo(minX + k, maxY); ctx.lineTo(minX, maxY); ctx.lineTo(minX, maxY - k);
      ctx.stroke();
      if (label) {
        ctx.font = '600 13px Manrope, system-ui, sans-serif';
        var tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = confirm > 0 ? 'rgba(255, 182, 39, 0.95)' : 'rgba(247, 240, 230, 0.14)';
        ctx.fillRect(minX, minY - 28, tw, 22);
        ctx.fillStyle = confirm > 0 ? '#1A0E08' : 'rgba(247, 240, 230, 0.85)';
        ctx.fillText(label, minX + 9, minY - 12.5);
      }
    }

    var last = null; // last frame, redrawn after a resize clears the canvas
    function fit() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width === W * dpr) return;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (last) draw(last[0], last[1], last[2]);
    }
    fit();
    window.addEventListener('resize', fit);

    // The hand turns and leans toward the visitor's mouse or finger.
    var follow = { x: 0, y: 0, tx: 0, ty: 0, active: false };
    var hero = document.querySelector('.hero');
    function onPointer(e) {
      var r = canvas.getBoundingClientRect();
      if (!r.width) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      follow.tx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth * 0.45)));
      follow.ty = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight * 0.45)));
      follow.active = true;
    }
    if (hero && !reduceMotion) {
      hero.addEventListener('pointermove', onPointer, { passive: true });
      hero.addEventListener('pointerdown', onPointer, { passive: true });
      hero.addEventListener('pointerleave', function () { follow.tx = 0; follow.ty = 0; follow.active = false; });
    }

    var MOVE = 700, HOLD = 1800, FILL = 900, CYCLE = MOVE + HOLD;
    var start = performance.now(), lastIdx = -1, running = true;

    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      if (!homeVisible()) { start += 16; return; }
      follow.x += (follow.tx - follow.x) * 0.08;
      follow.y += (follow.ty - follow.y) * 0.08;
      followState.x = follow.x; followState.y = follow.y;
      var t = Math.max(0, now - start), idx = Math.floor(t / CYCLE) % POSES.length, local = t % CYCLE;
      var prev = POSES[(idx + POSES.length - 1) % POSES.length], cur = POSES[idx];
      var pose = local < MOVE ? lerpPose(prev, cur, ease(local / MOVE)) : cur;
      var fill = local < MOVE ? 0 : Math.min(1, (local - MOVE) / FILL);
      var confirm = fill >= 1 ? Math.min(1, (local - MOVE - FILL) / 250) : 0;
      holdEl.style.transform = 'scaleX(' + fill.toFixed(3) + ')';
      last = [landmarks(pose, now), confirm, local < MOVE ? '' : (confirm > 0 ? cur.text : 'Hold steady')];
      draw(last[0], last[1], last[2]);
      if (confirm > 0 && idx !== lastIdx) {
        lastIdx = idx;
        phraseEl.classList.add('swap');
        setTimeout(function () { phraseEl.textContent = cur.text; phraseEl.classList.remove('swap'); }, 180);
      }
    }

    last = [landmarks(POSES[0], 0), 1, POSES[0].text];
    draw(last[0], last[1], last[2]);
    if (reduceMotion) {
      holdEl.style.transform = 'scaleX(1)';
      return;
    }
    // Only animate while the hero is on screen.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var vis = entries[0].isIntersecting;
        if (vis && !running) { running = true; requestAnimationFrame(frame); }
        else if (!vis) running = false;
      }).observe(canvas);
    }
    requestAnimationFrame(frame);
  })();
  // ---------------------------------------------------------------
  // Scroll story: the phone mockup follows the step in view
  // ---------------------------------------------------------------
  (function story() {
    var phone = document.getElementById('storyPhone');
    var steps = document.querySelectorAll('.story-step');
    var dots = document.querySelectorAll('.story-dots i');
    if (!phone || !steps.length) return;
    function setStep(n) {
      phone.setAttribute('data-step', n);
      steps.forEach(function (st) { st.classList.toggle('is-active', st.getAttribute('data-step') === n); });
      dots.forEach(function (d, i) { d.classList.toggle('on', String(i + 1) === n); });
    }
    if (!('IntersectionObserver' in window)) return;
    var small = window.matchMedia && window.matchMedia('(max-width: 900px)');
    // Desktop: the sticky phone follows the step in the middle of the screen.
    var io = new IntersectionObserver(function (entries) {
      if (small && small.matches) return;
      entries.forEach(function (en) { if (en.isIntersecting) setStep(en.target.getAttribute('data-step')); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (st) { io.observe(st); });
    // Phones: all steps are listed, and the phone plays them in a loop while visible.
    var visible = false, n = 1;
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0.3 }).observe(phone);
    setInterval(function () {
      if (!small || !small.matches || !visible || reduceMotion || !homeVisible()) return;
      n = n % 3 + 1;
      setStep(String(n));
    }, 2800);
  })();

  // ---------------------------------------------------------------
  // Light / dark theme switch (remembered on this device)
  // ---------------------------------------------------------------
  (function theme() {
    var btns = document.querySelectorAll('.theme-btn');
    if (!btns.length) return;
    var root = document.documentElement;
    function sync() {
      var dark = root.getAttribute('data-theme') === 'dark';
      btns.forEach(function (btn) {
        btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
        btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      });
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#120F2B' : '#EFEAFB');
    }
    btns.forEach(function (btn) { btn.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') !== 'dark';
      if (!reduceMotion) {
        root.classList.add('theme-anim');
        setTimeout(function () { root.classList.remove('theme-anim'); }, 600);
      }
      root.setAttribute('data-theme', dark ? 'dark' : 'light');
      try { localStorage.setItem('ala_theme', dark ? 'dark' : 'light'); } catch (e) { /* private mode */ }
      sync();
    }); });
    sync();
  })();

  // ---------------------------------------------------------------
  // Magnetic buttons: ease slightly toward the cursor (mouse only)
  // ---------------------------------------------------------------
  (function magnets() {
    if (reduceMotion || !window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    document.querySelectorAll('.home .btn').forEach(function (b) {
      b.classList.add('magnet');
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        b.classList.add('pulling');
        b.style.setProperty('--mx', (x * 7).toFixed(1) + 'px');
        b.style.setProperty('--my', (y * 5).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', function () {
        b.classList.remove('pulling');
        b.style.setProperty('--mx', '0px');
        b.style.setProperty('--my', '0px');
      });
    });
  })();
})();
