/*
 * ALL-LANGUAGE-AI — hero3d.js
 * Decorative 3D hand for the home screen. It acts out a few of the app's
 * built-in signs and shows what each one says. Purely visual: if WebGL or the
 * CDN is unavailable, the soft CSS orb behind it simply stays.
 * ES module, loaded with <script type="module">; never blocks the app.
 */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const host = document.getElementById('hero3d');
const caption = document.getElementById('heroCaption');
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

// Finger curl: 0 = straight, 1 = fully curled. Order: index, middle, ring, pinky.
const POSES = [
  { text: 'Hello',        fingers: [0, 0, 0, 0],       thumb: 0,    spread: 1,   rotY: 0.15, wave: true },
  { text: 'I need water', fingers: [0, 0, 1, 1],       thumb: 0.95, spread: 1.6, rotY: 0.1 },
  { text: 'Thank you',    fingers: [0, 1, 1, 0],       thumb: 0,    spread: 1.2, rotY: -0.1 },
  { text: 'Yes',          fingers: [1, 1, 1, 1],       thumb: 0,    spread: 0,   rotY: 0.85, thumbUp: true },
  { text: 'I am okay',    fingers: [0.62, 0.05, 0, 0], thumb: 0.62, spread: 0.9, rotY: 0.05 }
];
const HOLD_MS = 2600;

async function init() {
  if (!host || !webglOK()) return;
  let THREE;
  try { THREE = await import(THREE_URL); } catch (e) { return; }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.35, 6.2);

  // Soft studio light: lavender fill, warm peach rim, white key.
  scene.add(new THREE.HemisphereLight(0xF3F0FF, 0xFFD9C7, 1.35));
  const key = new THREE.DirectionalLight(0xFFFFFF, 1.6); key.position.set(2.5, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xFF9C70, 2.2); rim.position.set(-3, 1.5, -2.5); scene.add(rim);
  const back = new THREE.DirectionalLight(0x8E7CFF, 1.6); back.position.set(3, -1, -3); scene.add(back);

  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xCBC2FF, roughness: 0.38, metalness: 0.0,
    clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 1, sheenColor: new THREE.Color(0xFFD2BE), sheenRoughness: 0.5
  });

  const hand = new THREE.Group();
  const wrist = new THREE.Group();
  wrist.add(hand);
  scene.add(wrist);
  wrist.position.y = -0.7;

  // Palm: a rounded slab (rounded-rectangle outline, extruded with a soft bevel).
  const pw = 0.86, ph = 0.86, pr = 0.3;
  const shape = new THREE.Shape();
  shape.moveTo(-pw / 2 + pr, -ph / 2);
  shape.lineTo(pw / 2 - pr, -ph / 2);
  shape.quadraticCurveTo(pw / 2, -ph / 2, pw / 2, -ph / 2 + pr);
  shape.lineTo(pw / 2 + 0.04, ph / 2 - pr);
  shape.quadraticCurveTo(pw / 2 + 0.04, ph / 2, pw / 2 - pr, ph / 2);
  shape.lineTo(-pw / 2 + pr, ph / 2);
  shape.quadraticCurveTo(-pw / 2 - 0.04, ph / 2, -pw / 2 - 0.04, ph / 2 - pr);
  shape.lineTo(-pw / 2, -ph / 2 + pr);
  shape.quadraticCurveTo(-pw / 2, -ph / 2, -pw / 2 + pr, -ph / 2);
  const palmGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 10, curveSegments: 24 });
  palmGeo.center();
  const palm = new THREE.Mesh(palmGeo, skin);
  palm.position.y = 0.55;
  hand.add(palm);
  // Wrist: a short tapered capsule.
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 12, 24), skin);
  arm.scale.set(1.15, 1, 0.7);
  arm.position.y = -0.1;
  hand.add(arm);

  function makeFinger(x, y, lens, r, baseTilt) {
    const base = new THREE.Group();
    base.position.set(x, y, 0);
    base.rotation.z = baseTilt;
    hand.add(base);
    const joints = [];
    let parent = base;
    lens.forEach(function (len, i) {
      const j = new THREE.Group();
      if (i > 0) j.position.y = lens[i - 1];
      parent.add(j);
      const rad = r * (1 - i * 0.08);
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(rad, Math.max(0.01, len - rad * 0.4), 10, 20), skin);
      seg.position.y = len / 2;
      j.add(seg);
      joints.push(j);
      parent = j;
    });
    return { base: base, joints: joints, tilt: baseTilt };
  }

  const fingers = [
    makeFinger(-0.36, 1.0, [0.46, 0.3, 0.24], 0.115, 0.06),  // index
    makeFinger(-0.12, 1.06, [0.5, 0.33, 0.25], 0.12, 0.0),   // middle
    makeFinger(0.13, 1.03, [0.46, 0.31, 0.24], 0.115, -0.06), // ring
    makeFinger(0.37, 0.93, [0.36, 0.25, 0.2], 0.1, -0.14)    // pinky
  ];
  const thumb = makeFinger(-0.46, 0.3, [0.36, 0.3, 0.24], 0.13, 0.95);
  thumb.base.position.z = 0.08;

  // Current (animated) values.
  const cur = { fingers: [0, 0, 0, 0], thumb: 0, spread: 1, rotY: 0, thumbUp: 0 };
  let poseIndex = 0, poseSince = performance.now();
  const lerp = (a, b, t) => a + (b - a) * t;

  function applyPose() {
    fingers.forEach(function (f, i) {
      const c = cur.fingers[i];
      f.joints[0].rotation.x = c * 1.45;
      f.joints[1].rotation.x = c * 1.7;
      f.joints[2].rotation.x = c * 1.1;
      f.base.rotation.z = f.tilt * cur.spread * 1.8;
    });
    const t = cur.thumb, up = cur.thumbUp;
    thumb.base.rotation.z = lerp(lerp(0.95, 0.35, t), 0.12, up);
    thumb.base.rotation.x = lerp(0.65 * t, -0.15, up);
    thumb.base.rotation.y = lerp(-0.4 * t, 0, up);
    thumb.joints[1].rotation.z = lerp(-0.65 * t, 0, up);
    thumb.joints[2].rotation.z = lerp(-0.55 * t, 0, up);
    thumb.joints[1].rotation.x = 0.35 * t * (1 - up);
  }

  function setCaption(text) {
    if (!caption) return;
    caption.classList.remove('show');
    void caption.offsetWidth; // restart the fade
    caption.textContent = '“' + text + '”';
    caption.classList.add('show');
  }
  setCaption(POSES[0].text);

  // Gentle tilt toward the pointer on desktop.
  let px = 0, py = 0;
  window.addEventListener('pointermove', function (e) {
    px = (e.clientX / window.innerWidth - 0.5) * 2;
    py = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(host);
  else window.addEventListener('resize', resize);

  let visible = true;
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }).observe(host);
  }

  let last = performance.now(), shown = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden || host.offsetParent === null) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!reduceMotion && now - poseSince > HOLD_MS) {
      poseIndex = (poseIndex + 1) % POSES.length;
      poseSince = now;
      setCaption(POSES[poseIndex].text);
    }
    const p = POSES[poseIndex];
    const k = 1 - Math.pow(0.0025, dt); // smooth, frame-rate independent easing
    for (let i = 0; i < 4; i++) cur.fingers[i] = lerp(cur.fingers[i], p.fingers[i], k);
    cur.thumb = lerp(cur.thumb, p.thumb, k);
    cur.spread = lerp(cur.spread, p.spread, k);
    cur.rotY = lerp(cur.rotY, p.rotY, k);
    cur.thumbUp = lerp(cur.thumbUp, p.thumbUp ? 1 : 0, k);
    applyPose();

    const s = now / 1000;
    const wave = p.wave && !reduceMotion ? Math.sin(s * 5) * 0.16 : 0;
    wrist.rotation.z = lerp(wrist.rotation.z, wave + px * -0.08, 0.12);
    wrist.rotation.y = cur.rotY + px * 0.25;
    wrist.rotation.x = -0.12 + py * 0.12;
    wrist.position.y = -0.7 + (reduceMotion ? 0 : Math.sin(s * 1.3) * 0.06);

    renderer.render(scene, camera);
    if (!shown) { shown = true; host.classList.add('ready'); }
  }
  requestAnimationFrame(frame);
}

init();
