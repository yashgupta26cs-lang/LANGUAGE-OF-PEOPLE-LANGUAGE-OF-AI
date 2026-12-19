/*
 * ALL-LANGUAGE-AI — app.js
 * Sensor lifecycle (Camera, Mic, Location, STOP ALL), MediaPipe runner,
 * Conversation / Fingerspelling / Practice detection, speech in and out
 * (through voice-engine.js), the smart assistant (assistant.js), the
 * conversation transcript, sentence builder, SOS, tabs and screens.
 * Classic script (defer). MediaPipe is loaded with a dynamic import().
 * The only audio this app ever makes is intentional spoken output.
 */
(function () {
  'use strict';

  var G = window.ALAGestures;
  var T = window.ALATrainer;
  var V = window.ALAVoice;
  var A = window.ALAAssistant;
  var M = window.ALAMotion;
  var B = window.ALASignBook;
  var H = window.ALAHandSVG;

  // ---------- Constants ----------
  var MP_VERSION = '0.10.14';
  var MP_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VERSION;
  var MP_ESM = MP_BASE + '/vision_bundle.mjs';
  var MP_WASM = MP_BASE + '/wasm';
  var MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';
  var SETTINGS_KEY = 'ala_settings_v1';
  var LEARNED_KEY = 'ala_book_learned_v1';

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    btnCamera: $('btnCamera'), camState: $('camState'), btnFlip: $('btnFlip'),
    btnMic: $('btnMic'), micState: $('micState'),
    btnLocation: $('btnLocation'), locState: $('locState'),
    btnStopAll: $('btnStopAll'), notice: $('notice'),
    stage: $('stage'), video: $('video'), overlay: $('overlay'), stageOff: $('stageOff'),
    modelBadge: $('modelBadge'), handStatus: $('handStatus'),
    detLabel: $('detLabel'), detSource: $('detSource'), holdProgress: $('holdProgress'), holdBar: $('holdBar'),
    spokenText: $('spokenText'), replyText: $('replyText'), replyInterim: $('replyInterim'), micNotice: $('micNotice'),
    screenHome: $('screenHome'), screenApp: $('screenApp'), screenBook: $('screenBook'), btnStart: $('btnStart'), btnHome: $('btnHome'),
    btnCameraInline: $('btnCameraInline'),
    stageMessage: $('stageMessage'), drawer: $('drawer'), scrim: $('scrim'), btnDrawerClose: $('btnDrawerClose'),
    tabQuick: $('tabQuick'), tabTeach: $('tabTeach'), tabGuide: $('tabGuide'), tabVoice: $('tabVoice'),
    panelQuick: $('panelQuick'), panelTeach: $('panelTeach'), panelGuide: $('panelGuide'), panelVoice: $('panelVoice'),
    sentenceText: $('sentenceText'), btnSpeakAll: $('btnSpeakAll'), btnRepeat: $('btnRepeat'), btnClear: $('btnClear'),
    modeAuto: $('modeAuto'), modeSentence: $('modeSentence'),
    voiceSelect: $('voiceSelect'), rateRange: $('rateRange'), rateValue: $('rateValue'), langSelect: $('langSelect'),
    locInfo: $('locInfo'), builtinList: $('builtinList'),
    teachPhrase: $('teachPhrase'), btnCapture: $('btnCapture'), captureProgress: $('captureProgress'),
    captureBar: $('captureBar'), captureStatus: $('captureStatus'),
    customList: $('customList'), customCount: $('customCount'),
    btnExport: $('btnExport'), btnImport: $('btnImport'), importFile: $('importFile'),
    quickGrid: $('quickGrid'), btnSOS: $('btnSOS'), sosState: $('sosState'),
    outLangSelect: $('outLangSelect'),
    spokenCard: $('spokenCard'), replyCard: $('replyCard'), homeGuide: $('homeGuide'), siteHeader: $('siteHeader'),
    // v6
    modeConv: $('modeConv'), modeSpell: $('modeSpell'), modeHint: $('modeHint'),
    spellCard: $('spellCard'), spellText: $('spellText'), spellLetters: $('spellLetters'), spellNumbers: $('spellNumbers'),
    btnSpellSpace: $('btnSpellSpace'), btnSpellBack: $('btnSpellBack'), btnSpellClear: $('btnSpellClear'), btnSpellSpeak: $('btnSpellSpeak'),
    practiceCard: $('practiceCard'), practiceIll: $('practiceIll'), practiceWord: $('practiceWord'), practiceSteps: $('practiceSteps'),
    practiceStatus: $('practiceStatus'), practiceBar: $('practiceBar'), practiceNote: $('practiceNote'), btnPracticeExit: $('btnPracticeExit'),
    smartReplies: $('smartReplies'), convoList: $('convoList'), btnConvoClear: $('btnConvoClear'),
    phraseNatural: $('phraseNatural'), phraseExact: $('phraseExact'),
    toneGroup: $('toneGroup'), tierGroup: $('tierGroup'), neuralPanel: $('neuralPanel'), personaSelect: $('personaSelect'),
    neuralBar: $('neuralBar'), neuralStatus: $('neuralStatus'),
    byokPanel: $('byokPanel'), byokProvider: $('byokProvider'), byokKey: $('byokKey'), byokVoice: $('byokVoice'),
    btnByokSave: $('btnByokSave'), btnByokForget: $('btnByokForget')
  };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var ctx = el.overlay.getContext('2d');

  // ---------- State ----------
  var state = {
    stream: null, facing: 'user', camOn: false, starting: false,
    landmarker: null, modelPromise: null, rafId: 0, lastVideoTime: -1,
    hands: [], frameId: 0, aspect: 4 / 3,
    micOn: false, recognition: null, replies: [],
    locOn: false, locBusy: false, location: null, geoToken: 0,
    autoSpeak: true, sentence: [], lastSpoken: null,
    userPickedVoice: false,
    capturing: false,
    outLang: 'en',          // language signs and quick phrases are spoken in
    phrasing: 'natural',    // 'natural' polite sentences or 'exact' word readout
    detectMode: 'conv',     // 'conv' | 'spell'
    spellNumbers: false,
    spellBuf: '',
    convo: [],
    lastSign: null,         // { token, time } for rapid-sequence smoothing
    lastMotion: { id: '', time: -Infinity },
    matchCache: {},
    practice: null,
    pendingTrain: null
  };
  var OUT_LANGS = ['en', 'hi-IN', 'kn-IN', 'ta-IN', 'te-IN', 'ml-IN', 'mr-IN', 'bn-IN', 'es-ES'];
  function baseLang(tag) { return String(tag || '').toLowerCase().split(/[-_]/)[0]; }

  var convStab = new G.Stabilizer(G.HOLD_MS, G.COOLDOWN_MS);
  var spellStab = new G.Stabilizer(650, 700);
  var practiceStab = new G.Stabilizer(900, 1e9);
  var convVote = new G.VoteSmoother(8, 5, 3);
  var spellVote = new G.VoteSmoother(8, 5, 3);
  var practiceVote = new G.VoteSmoother(8, 4, 3);
  var motion = M.create();
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  // ---------- Helpers ----------
  var noticeTimer = 0;
  function notice(msg, isError, ms) {
    el.notice.textContent = msg;
    el.notice.classList.toggle('error', !!isError);
    el.notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { el.notice.hidden = true; }, ms || 6000);
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function setSensor(btn, stateEl, mode, label) {
    btn.classList.remove('on', 'busy', 'error');
    if (mode !== 'off') btn.classList.add(mode);
    btn.setAttribute('aria-pressed', mode === 'on' ? 'true' : 'false');
    stateEl.textContent = label || (mode === 'on' ? 'On' : 'Off');
    if (btn === el.btnCamera) el.btnFlip.hidden = mode !== 'on';
  }

  function setText(node, text, placeholder) {
    node.textContent = text;
    node.classList.toggle('placeholder', !!placeholder);
  }
  function setPressed(buttons, on) { buttons.forEach(function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        autoSpeak: state.autoSpeak,
        voiceURI: state.userPickedVoice ? el.voiceSelect.value : '',
        lang: el.langSelect.value,
        outLang: state.outLang,
        phrasing: state.phrasing
      }));
    } catch (e) { /* storage blocked: settings stay for this visit only */ }
  }

  // =====================================================================
  // SPEECH OUT (voice-engine.js does the speaking)
  // =====================================================================
  function primeSpeech() { V.prime(); }

  /** English voice region: the chosen English device voice, else the caption language, else India. */
  function englishTag() {
    var v = state.userPickedVoice ? V.voiceByURI(el.voiceSelect.value) : null;
    if (v && baseLang(v.lang) === 'en') return v.lang;
    var cap = el.langSelect.value || '';
    if (baseLang(cap) === 'en') return cap;
    var nav = navigator.language || '';
    return baseLang(nav) === 'en' ? nav : 'en-IN';
  }

  /** Speaks an already-localised phrase { text, lang }. opts.log=false keeps it out of the transcript. */
  function say(p, hooks, opts) {
    hooks = hooks || {};
    opts = opts || {};
    if (!p || !p.text) { if (hooks.end) hooks.end(); return; }
    var lang = baseLang(p.lang) === 'en' ? englishTag() : p.lang;
    state.lastSpoken = { text: p.text, lang: p.lang };
    setText(el.spokenText, p.text, false);
    if (opts.log !== false) logConvo('me', p.text, lang);
    V.speak(p.text, {
      lang: lang,
      voiceURI: state.userPickedVoice ? el.voiceSelect.value : '',
      onstart: function () { el.spokenCard.classList.add('speaking'); if (hooks.start) hooks.start(); },
      onend: function () { el.spokenCard.classList.remove('speaking'); if (hooks.end) hooks.end(); }
    });
  }

  /** Speaks plain English app text (quick phrases, SOS) in the chosen output language. */
  function speak(text, hooks, opts) {
    text = String(text || '').trim();
    if (!text) return;
    say(A.localizeText(text, state.outLang), hooks, opts);
  }

  /** What to say for one recognised sign, following the phrasing setting. */
  function phraseForToken(tok) {
    if (tok.custom) {
      var entry = tok.bookId && B.byId(tok.bookId);
      if (entry) return A.pick(entry.naturalSpeech, state.outLang);
      var scriptLang = A.scriptLang(tok.text);
      if (scriptLang) return { text: tok.text, lang: scriptLang };
      return A.localizeText(tok.text, state.outLang);
    }
    return A.smooth([tok], state.outLang, state.phrasing);
  }

  // ---------- Voice list ----------
  function populateVoices() {
    if (!V.hasTTS) {
      el.voiceSelect.innerHTML = '';
      var o = document.createElement('option');
      o.value = ''; o.textContent = 'Speech not supported in this browser';
      el.voiceSelect.appendChild(o);
      el.voiceSelect.disabled = true;
      return;
    }
    var voices = V.getVoices();
    if (!voices.length) return;
    var previous = el.voiceSelect.value;
    el.voiceSelect.innerHTML = '';
    voices.forEach(function (v) {
      var o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = (V.isNatural(v) ? 'Natural · ' : '') + v.name + ' — ' + v.lang;
      el.voiceSelect.appendChild(o);
    });
    var saved = loadSettings().voiceURI;
    if (previous && V.voiceByURI(previous)) {
      el.voiceSelect.value = previous;
    } else if (saved && V.voiceByURI(saved)) {
      el.voiceSelect.value = saved;
      state.userPickedVoice = true;
    } else {
      pickVoiceForLang(state.outLang !== 'en' ? state.outLang : englishTag());
    }
  }
  function pickVoiceForLang(lang) {
    var best = V.bestVoiceFor(lang);
    if (best) el.voiceSelect.value = best.voiceURI;
    return best;
  }
  function outLangName(lang) {
    var opt = Array.prototype.filter.call(el.outLangSelect.options, function (o) { return o.value === lang || baseLang(o.value) === baseLang(lang); })[0];
    return opt ? opt.textContent.replace(/^\S+\s/, '') : lang;
  }

  V.on(function (ev) {
    if (ev.type === 'voices') populateVoices();
    else if (ev.type === 'notice') notice(ev.message, true, 9000);
    else if (ev.type === 'online-voice') notice('Speaking ' + outLangName(ev.lang) + ' with an online voice, because this device has no ' + outLangName(ev.lang) + ' voice.', false, 6000);
    else if (ev.type === 'neural' || ev.type === 'settings') renderVoiceTier(ev);
  });

  // =====================================================================
  // CONVERSATION TRANSCRIPT + SMART REPLIES
  // =====================================================================
  function timeLabel(d) {
    try { return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function logConvo(who, text, lang) {
    state.convo.push({ who: who, text: text, lang: lang, t: new Date() });
    if (state.convo.length > 60) state.convo.shift();
    renderConvo();
  }
  function renderConvo() {
    var list = el.convoList;
    list.innerHTML = '';
    if (!state.convo.length) {
      var li0 = document.createElement('li');
      li0.className = 'empty';
      li0.textContent = 'What you sign and what they say will appear here.';
      list.appendChild(li0);
      return;
    }
    state.convo.forEach(function (m) {
      var li = document.createElement('li');
      li.className = 'convo-item ' + (m.who === 'me' ? 'me' : 'them');
      var meta = document.createElement('span');
      meta.className = 'convo-meta';
      meta.textContent = (m.who === 'me' ? 'You' : 'Them') + ' · ' + timeLabel(m.t);
      var p = document.createElement('p');
      p.className = 'convo-text';
      p.textContent = m.text;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'convo-replay';
      btn.setAttribute('aria-label', 'Say again: ' + m.text);
      btn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-speaker"/></svg>';
      btn.addEventListener('click', function () {
        primeSpeech();
        V.speak(m.text, { lang: m.lang, onstart: function () { el.spokenCard.classList.add('speaking'); }, onend: function () { el.spokenCard.classList.remove('speaking'); } });
      });
      li.appendChild(meta);
      li.appendChild(p);
      li.appendChild(btn);
      list.appendChild(li);
    });
    list.scrollTop = list.scrollHeight;
  }

  function showSmartReplies(transcript) {
    var r = A.analyze(transcript, state.outLang);
    var box = el.smartReplies;
    box.innerHTML = '';
    if (!r.replies.length) { box.hidden = true; return; }
    var head = document.createElement('p');
    head.className = 'smart-head';
    head.textContent = r.kind === 'yesno' ? 'Tap to answer, or sign it' : r.kind === 'question' ? 'Quick answers' : 'Quick replies';
    box.appendChild(head);
    r.replies.forEach(function (rep) {
      var entry = rep.sign && B.byId(rep.sign);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'reply-chip';
      if (entry) b.innerHTML = H.render(entry.svg, 'chip-ill');
      var txt = document.createElement('span');
      txt.className = 'reply-text';
      txt.textContent = rep.text;
      b.appendChild(txt);
      if (entry) {
        var hint = document.createElement('span');
        hint.className = 'reply-sign';
        hint.textContent = 'Sign: ' + entry.word;
        b.appendChild(hint);
      }
      b.addEventListener('click', function () {
        primeSpeech();
        say({ text: rep.text, lang: rep.lang });
        box.hidden = true;
        if (rep.action === 'spell') setDetectMode('spell');
      });
      box.appendChild(b);
    });
    box.hidden = false;
  }

  // =====================================================================
  // SENTENCE BUILDER + OUTPUT MODE
  // =====================================================================
  function renderSentence() {
    var empty = !state.sentence.length;
    el.sentenceText.textContent = empty ? 'Your signs will collect here.' : state.sentence.map(function (t) { return t.text; }).join(' · ');
    el.sentenceText.classList.toggle('empty', empty);
  }

  function tokenFor(match) {
    return { gloss: match.gloss || A.glossOf(match.text), text: match.text, custom: !!match.custom, bookId: match.bookId || '' };
  }

  function onSignConfirmed(match) {
    var tok = tokenFor(match), now = performance.now();
    state.sentence.push(tok);
    if (state.sentence.length > 30) state.sentence.shift();
    renderSentence();
    if (!state.autoSpeak) return;
    // Rapid sequence: two signs that together make a known request become one polite sentence.
    if (state.phrasing === 'natural' && state.lastSign && now - state.lastSign.time < 3500) {
      var combo = A.combine([state.lastSign.token, tok], state.outLang);
      if (combo) { state.lastSign = null; say(combo); return; }
    }
    state.lastSign = { token: tok, time: now };
    say(phraseForToken(tok));
  }

  function setMode(auto) {
    state.autoSpeak = auto;
    setPressed([el.modeAuto, el.modeSentence], auto ? el.modeAuto : el.modeSentence);
    saveSettings();
  }
  function setPhrasing(p) {
    state.phrasing = p === 'exact' ? 'exact' : 'natural';
    setPressed([el.phraseNatural, el.phraseExact], state.phrasing === 'exact' ? el.phraseExact : el.phraseNatural);
    saveSettings();
  }

  // =====================================================================
  // CAMERA + MEDIAPIPE
  // =====================================================================
  function setModelBadge(mode, text) {
    el.modelBadge.className = 'stage-loading' + (mode === 'error' ? ' error' : '');
    el.modelBadge.textContent = text;
    el.modelBadge.hidden = mode === 'ready' || mode === 'idle';
  }

  function ensureModel() {
    if (state.landmarker) return Promise.resolve(state.landmarker);
    if (state.modelPromise) return state.modelPromise;
    setModelBadge('loading', 'Getting ready');
    state.modelPromise = import(MP_ESM).then(function (mp) {
      return mp.FilesetResolver.forVisionTasks(MP_WASM).then(function (fileset) {
        var opts = function (delegate) {
          return {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: delegate },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.6,
            minHandPresenceConfidence: 0.6,
            minTrackingConfidence: 0.5
          };
        };
        // GPU is much faster on phones; fall back to CPU where WebGL is unavailable.
        return mp.HandLandmarker.createFromOptions(fileset, opts('GPU')).catch(function () {
          return mp.HandLandmarker.createFromOptions(fileset, opts('CPU'));
        });
      });
    }).then(function (lm) {
      state.landmarker = lm;
      setModelBadge('ready', '');
      return lm;
    }).catch(function (err) {
      state.modelPromise = null;
      setModelBadge('error', 'Sign reading could not load. Check your internet and turn the camera on again.');
      notice('Sign reading needs an internet connection the first time. Quick speak still works.', true, 9000);
      console.warn('[ALL-LANGUAGE-AI] model load failed', err);
      throw err;
    });
    return state.modelPromise;
  }

  function updateStageSize() {
    var w = el.video.videoWidth, h = el.video.videoHeight;
    if (!w || !h) return;
    state.aspect = w / h;
    el.stage.style.setProperty('--ar', w + ' / ' + h);
    el.stage.style.setProperty('--ar-num', String(w / h));
    if (el.overlay.width !== w) el.overlay.width = w;
    if (el.overlay.height !== h) el.overlay.height = h;
  }

  function applyMirror() {
    var mirror = state.facing === 'user';
    var track = state.stream && state.stream.getVideoTracks()[0];
    if (track && track.getSettings) {
      var fm = track.getSettings().facingMode;
      if (fm === 'environment') mirror = false;
      else if (fm === 'user') mirror = true;
    }
    el.stage.classList.toggle('mirror', mirror);
  }

  function stopStream() {
    if (state.stream) {
      state.stream.getTracks().forEach(function (t) { t.stop(); });
      state.stream = null;
    }
    el.video.srcObject = null;
  }

  function startCamera() {
    primeSpeech(); // this tap unlocks automatic spoken output on mobile
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setSensor(el.btnCamera, el.camState, 'error', 'Unavailable');
      notice('The camera is not available in this browser. Try Chrome, Safari or Edge.', true);
      return Promise.resolve();
    }
    if (state.starting) return Promise.resolve();
    state.starting = true;
    setSensor(el.btnCamera, el.camState, 'busy', '…');
    stopStream();
    var constraints = { audio: false, video: { facingMode: { ideal: state.facing }, width: { ideal: 640 }, height: { ideal: 480 } } };
    return navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
      state.stream = stream;
      el.video.srcObject = stream;
      return el.video.play().catch(function () { /* autoplay+muted normally allows this */ });
    }).then(function () {
      if (!state.stream) return; // STOP ALL pressed while starting
      state.camOn = true;
      applyMirror();
      updateStageSize();
      el.stage.classList.add('live');
      el.stageOff.hidden = true;
      if (!state.landmarker) setModelBadge('loading', 'Getting ready');
      setSensor(el.btnCamera, el.camState, 'on');
      state.lastVideoTime = -1;
      cancelAnimationFrame(state.rafId);
      state.rafId = requestAnimationFrame(loop);
      ensureModel().catch(function () { /* badge + notice already shown */ });
    }).catch(function (err) {
      stopStream();
      state.camOn = false;
      var denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      setSensor(el.btnCamera, el.camState, 'error', denied ? 'Blocked' : 'Off');
      notice(denied ? 'Camera access is blocked. Allow it in your browser settings, then tap Camera again.'
        : 'The camera could not start. Close other apps using it and try again.', true, 9000);
    }).then(function () { state.starting = false; });
  }

  function resetDetection() {
    convStab.reset(); spellStab.reset(); practiceStab.reset();
    convVote.reset(); spellVote.reset(); practiceVote.reset();
    motion.reset();
  }

  function stopCamera() {
    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    stopStream();
    state.camOn = false;
    state.hands = [];
    ctx.clearRect(0, 0, el.overlay.width, el.overlay.height);
    el.stage.classList.remove('live', 'holding', 'confirmed');
    el.stageOff.hidden = false;
    el.stageMessage.hidden = true;
    setModelBadge('idle', '');
    resetDetection();
    showDetection(null, '', { status: 'none', progress: 0 }, false);
    setSensor(el.btnCamera, el.camState, 'off');
  }

  function flipCamera() {
    state.facing = state.facing === 'user' ? 'environment' : 'user';
    if (state.camOn) startCamera();
    else notice('The ' + (state.facing === 'user' ? 'front' : 'back') + ' camera will be used.', false, 3000);
  }

  function loop() {
    if (!state.camOn) return;
    state.rafId = requestAnimationFrame(loop);
    var v = el.video;
    if (!state.landmarker || v.readyState < 2) return;
    if (v.currentTime === state.lastVideoTime) return;
    state.lastVideoTime = v.currentTime;
    updateStageSize();
    var res;
    try { res = state.landmarker.detectForVideo(v, performance.now()); } catch (e) { return; }
    var hands = (res && res.landmarks) || [];
    state.hands = hands;
    state.frameId++;
    processHands(hands, performance.now());
  }

  function processHands(hands, now) {
    if (state.capturing) {
      G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, '#F7F0E6');
      return;
    }
    if (state.practice) { practiceFrame(hands, now); return; }
    var ev = motion.push(hands, state.aspect, now, state.detectMode);
    if (state.detectMode === 'spell') spellFrame(hands, now, ev);
    else convFrame(hands, now, ev);
  }

  // ---------- Conversation Mode ----------
  function convFrame(hands, now, ev) {
    var match = null;
    if (hands.length) {
      var custom = T.match(hands, state.aspect); // signs you taught are always checked first
      if (custom) match = { id: 'custom:' + custom.id, text: custom.text, custom: true, bookId: custom.bookId, name: 'MY SIGN' };
      else {
        var b = G.classify(hands, state.aspect);
        if (b) match = b;
      }
    }
    if (match) state.matchCache[match.id] = match;
    var voted = convVote.push(match ? match.id : null);
    var vm = voted ? state.matchCache[voted] : null;

    if (ev && !(vm && vm.custom)) {
      var sign = G.byId(ev.id);
      if (sign && !(state.lastMotion.id === ev.id && now - state.lastMotion.time < G.COOLDOWN_MS)) {
        state.lastMotion = { id: ev.id, time: now };
        convStab.reset();
        convVote.reset();
        G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, '#FFB627');
        showDetection(sign, sign.name, { status: 'confirmed', progress: 1 }, true);
        onSignConfirmed(sign);
        return;
      }
    }
    if (motion.moving && vm) convStab.hold(now);
    var r = convStab.update(voted, now);
    G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, r.status === 'confirmed' ? '#FFB627' : '#F7F0E6');
    showDetection(vm, vm ? vm.name : '', r, hands.length > 0);
    if (r.fired && vm) onSignConfirmed(vm);
  }

  // ---------- Fingerspelling Mode ----------
  function spellLabel(id) {
    if (!id) return '';
    if (id === 'SPACE') return 'Space';
    if (id === 'DEL') return 'Delete';
    if (/^custom:/.test(id)) return (state.matchCache[id] || {}).text || 'My sign';
    return (/^\d$/.test(id) ? 'Number ' : 'Letter ') + id;
  }
  function spellFrame(hands, now, ev) {
    var id = null;
    if (hands.length) {
      var custom = T.match(hands, state.aspect);
      if (custom) {
        id = 'custom:' + custom.id;
        state.matchCache[id] = { id: id, text: custom.text, custom: true, bookId: custom.bookId };
      } else id = G.classifySpell(hands, state.aspect, state.spellNumbers);
    }
    if (ev) {
      spellStab.reset();
      spellVote.reset();
      G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, '#FFB627');
      if (ev.id === 'wave') { speakSpelled(); showDetection({ text: 'Speak word' }, 'WAVE', { status: 'confirmed', progress: 1 }, true); }
      else { appendSpell(ev.id); showDetection({ text: 'Letter ' + ev.id }, 'TRACED', { status: 'confirmed', progress: 1 }, true); }
      return;
    }
    var voted = spellVote.push(id);
    if (motion.moving && voted) spellStab.hold(now);
    var r = spellStab.update(voted, now);
    G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, r.status === 'confirmed' ? '#FFB627' : '#F7F0E6');
    showDetection(voted ? { text: spellLabel(voted), custom: /^custom:/.test(voted) } : null, voted && /^custom:/.test(voted) ? 'MY SIGN' : '', r, hands.length > 0);
    if (!r.fired || !voted) return;
    if (voted === 'SPACE') spellSpace();
    else if (voted === 'DEL') spellBack();
    else if (/^custom:/.test(voted)) appendWord(state.matchCache[voted].text);
    else appendSpell(voted);
  }
  function renderSpell() {
    var t = state.spellBuf;
    setText(el.spellText, t ? t.replace(/ /g, '\u2009·\u2009') : (state.spellNumbers ? 'Show a number' : 'Spell a letter'), !t);
  }
  function appendSpell(ch) { state.spellBuf = (state.spellBuf + ch).slice(-60); renderSpell(); }
  function appendWord(w) { state.spellBuf = (state.spellBuf.replace(/\s+$/, '') + (state.spellBuf ? ' ' : '') + w + ' ').slice(-60); renderSpell(); }
  function spellSpace() { if (state.spellBuf && !/\s$/.test(state.spellBuf)) { state.spellBuf += ' '; renderSpell(); } }
  function spellBack() { state.spellBuf = state.spellBuf.replace(/\s+$/, '').slice(0, -1); renderSpell(); }
  function speakSpelled() {
    primeSpeech();
    var t = state.spellBuf.trim();
    if (!t) { notice('Spell something first.', false, 2500); return; }
    // Words are spoken as words ("RAHUL" -> "Rahul"); digit runs as numbers.
    var words = t.split(/\s+/).map(function (w) { return /^\d+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase(); }).join(' ');
    var lang = A.scriptLang(words) || 'en';
    say({ text: words, lang: lang });
  }

  function setDetectMode(mode) {
    state.detectMode = mode === 'spell' ? 'spell' : 'conv';
    setPressed([el.modeConv, el.modeSpell], state.detectMode === 'spell' ? el.modeSpell : el.modeConv);
    el.spellCard.hidden = state.detectMode !== 'spell';
    el.modeHint.textContent = state.detectMode === 'spell'
      ? 'Hold each letter still. Trace J and Z in the air.'
      : '30 signs, including moving signs like a wave.';
    resetDetection();
    renderSpell();
  }
  function setSpellNumbers(on) {
    state.spellNumbers = !!on;
    setPressed([el.spellLetters, el.spellNumbers], on ? el.spellNumbers : el.spellLetters);
    spellStab.reset(); spellVote.reset();
    renderSpell();
  }

  var lastStatusText = '';
  function showDetection(match, source, r, handVisible) {
    var status, cls = '';
    if (!state.camOn) status = 'Turn on the camera to start';
    else if (!handVisible) status = state.detectMode === 'spell' ? 'Show a letter to the camera' : 'Show a sign to the camera';
    else if (!match) status = motion.moving ? 'Moving…' : 'Hand found. Try a sign';
    else if (r.status === 'confirmed') { status = 'Got it'; cls = 'confirmed'; }
    else { status = 'Hold steady'; cls = 'holding'; }
    if (status !== lastStatusText) {
      el.handStatus.textContent = status;
      el.handStatus.className = 'hand-chip' + (cls ? ' ' + cls : '');
      lastStatusText = status;
    }
    el.stage.classList.toggle('holding', cls === 'holding');
    el.stage.classList.toggle('confirmed', cls === 'confirmed');
    var pct = Math.round((r.progress || 0) * 100);
    el.holdBar.style.transform = 'scaleX(' + (pct / 100) + ')';
    el.holdProgress.setAttribute('aria-valuenow', String(pct));
    el.holdProgress.classList.toggle('done', r.status === 'confirmed');
    el.detLabel.textContent = match ? '“' + match.text + '”' : '';
    el.detSource.textContent = match && (match.custom || source === 'MY SIGN') ? 'your sign' : '';
  }

  // =====================================================================
  // PRACTICE MODE (from the Sign Book)
  // =====================================================================
  function learnedMap() { try { return JSON.parse(localStorage.getItem(LEARNED_KEY)) || {}; } catch (e) { return {}; } }
  function markLearned(id) {
    var m = learnedMap();
    m[id] = Date.now();
    try { localStorage.setItem(LEARNED_KEY, JSON.stringify(m)); } catch (e) { /* private mode */ }
    window.dispatchEvent(new CustomEvent('ala:learned', { detail: { id: id } }));
  }

  function practiceKind(entry) {
    if (T.forBook(entry.id).length) return 'custom';
    var c = entry.check;
    if (!c) return 'free';
    return c.mode; // conv | spell | motion
  }

  function startPractice(entry) {
    if (!entry) return;
    state.practice = { entry: entry, done: false, kind: practiceKind(entry) };
    resetDetection();
    el.practiceIll.innerHTML = H.render(entry.svg);
    el.practiceWord.textContent = entry.word;
    el.practiceSteps.innerHTML = '';
    entry.steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; el.practiceSteps.appendChild(li); });
    var k = state.practice.kind;
    el.practiceNote.textContent = k === 'free'
      ? 'The camera cannot check this exact sign yet, so a steady 2-second practice counts. Use "Train this sign" in the Sign Book and next time the AI will check it.'
      : k === 'motion' ? 'Make the whole movement. The camera follows your hand.'
      : k === 'custom' ? 'Checking against the version you trained.'
      : 'The camera checks your handshape. ' + entry.tip;
    el.practiceBar.style.width = '0%';
    setPracticeStatus('Bring your hand into frame.', '');
    renderPracticeActions(false);
    el.practiceCard.hidden = false;
    showApp(true);
    if (!state.camOn) startCamera();
    el.practiceCard.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  function endPractice() {
    state.practice = null;
    el.practiceCard.hidden = true;
    stageMsg('');
    resetDetection();
  }
  function setPracticeStatus(text, cls) {
    if (el.practiceStatus.textContent !== text) el.practiceStatus.textContent = text;
    el.practiceStatus.className = 'practice-status' + (cls ? ' ' + cls : '');
  }
  function renderPracticeActions(done) {
    var row = document.getElementById('practiceActions');
    if (!row) {
      row = document.createElement('div');
      row.id = 'practiceActions';
      row.className = 'btn-row practice-actions';
      el.practiceCard.appendChild(row);
    }
    row.innerHTML = '';
    if (!done) { row.hidden = true; return; }
    row.hidden = false;
    var again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn btn-light btn-sm';
    again.textContent = 'Practise again';
    again.addEventListener('click', function () { if (state.practice) startPractice(state.practice.entry); });
    var back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn btn-outline-light btn-sm';
    back.textContent = 'Back to the Sign Book';
    back.addEventListener('click', function () { endPractice(); openBook(true); });
    row.appendChild(again);
    row.appendChild(back);
  }

  function practiceFrame(hands, now) {
    var P = state.practice, e = P.entry, c = e.check || {};
    var motionMode = c.mode === 'motion' && /^[JZ]$/.test(c.id) ? 'spell' : 'conv';
    var ev = motion.push(hands, state.aspect, now, motionMode);
    G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, P.done ? '#FFB627' : '#F7F0E6');
    if (P.done) return;
    if (!hands.length) {
      practiceVote.push(null);
      practiceStab.reset();
      el.practiceBar.style.width = '0%';
      setPracticeStatus('Bring your hand into frame.', '');
      return;
    }
    var hit = false, kind = P.kind;
    if (kind === 'custom') {
      var cm = T.match(hands, state.aspect);
      hit = !!cm && cm.bookId === e.id;
    } else if (kind === 'conv') {
      var b = G.classify(hands, state.aspect);
      hit = !!b && b.id === c.id;
    } else if (kind === 'spell') {
      hit = G.classifySpell(hands, state.aspect, /^\d+$/.test(c.id)) === c.id;
    } else if (kind === 'motion') {
      if (ev && ev.id === c.id) { practiceSuccess(); return; }
      setPracticeStatus(motion.moving ? 'Keep going…' : 'Now make the movement.', motion.moving ? 'holding' : '');
      return;
    } else {
      hit = !motion.moving; // free practice: a steady hand in frame
    }
    var voted = practiceVote.push(hit ? 'hit' : null);
    var r = practiceStab.update(voted, now);
    el.practiceBar.style.width = Math.round(r.progress * 100) + '%';
    if (r.fired || r.status === 'confirmed') { practiceSuccess(); return; }
    if (voted) setPracticeStatus('Hold steady…', 'holding');
    else setPracticeStatus(kind === 'free' ? 'Hold your hand steady.' : 'Hand found. Follow the steps on the card.', '');
  }

  function practiceSuccess() {
    var P = state.practice;
    if (!P || P.done) return;
    P.done = true;
    el.practiceBar.style.width = '100%';
    setPracticeStatus(P.kind === 'free' ? 'Great practice! Marked as practised.' : 'Great! Sign recognized!', 'confirmed');
    stageMsg('Great! Sign recognized!');
    setTimeout(function () { if (state.practice === P) stageMsg(''); }, 1800);
    markLearned(P.entry.id);
    renderPracticeActions(true);
    say(A.pick(P.entry.naturalSpeech, state.outLang));
  }

  // =====================================================================
  // MICROPHONE (speech to text for their reply)
  // =====================================================================
  function renderReplies() {
    if (state.replies.length) setText(el.replyText, state.replies[state.replies.length - 1], false);
    else setText(el.replyText, state.micOn ? 'Listening…' : 'Turn on the microphone to see what they say.', true);
  }

  function startMic() {
    primeSpeech();
    if (!SR) {
      el.micNotice.textContent = 'Live captions don\'t work in this browser. Try Chrome, Edge or Safari. Everything else still works.';
      el.micNotice.hidden = false;
      setSensor(el.btnMic, el.micState, 'error', 'Unavailable');
      return;
    }
    var rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = el.langSelect.value || 'en-IN';
    rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      // Ignore our own voice while the phone is speaking.
      if (V.isSpeaking()) return;
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        var txt = (res[0] && res[0].transcript || '').trim();
        if (!txt) continue;
        if (res.isFinal) {
          state.replies.push(txt);
          if (state.replies.length > 20) state.replies.shift();
          logConvo('them', txt, rec.lang);
          showSmartReplies(txt);
        } else {
          interim += txt + ' ';
        }
      }
      renderReplies();
      el.replyInterim.textContent = interim.trim();
    };
    rec.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        stopMic();
        setSensor(el.btnMic, el.micState, 'error', 'Blocked');
        notice('Microphone access is blocked. Allow it in your browser settings, then tap Mic again.', true, 9000);
      } else if (e.error === 'network') {
        notice('Live captions need an internet connection in this browser.', true);
      } else if (e.error === 'language-not-supported') {
        notice('Captions are not available for ' + rec.lang + ' here. Pick another language under Voice.', true);
      }
    };
    rec.onend = function () {
      // Browsers end continuous recognition after silence; keep listening while MIC is ON.
      if (state.micOn && state.recognition === rec) {
        setTimeout(function () {
          if (state.micOn && state.recognition === rec) { try { rec.start(); } catch (err) { /* already started */ } }
        }, 300);
      }
    };
    try {
      rec.start();
    } catch (err) {
      setSensor(el.btnMic, el.micState, 'error', 'Off');
      return;
    }
    state.recognition = rec;
    state.micOn = true;
    el.replyCard.classList.add('listening');
    el.micNotice.hidden = true;
    setSensor(el.btnMic, el.micState, 'on');
    renderReplies();
  }

  function stopMic() {
    state.micOn = false;
    var rec = state.recognition;
    state.recognition = null;
    if (rec) { try { rec.abort(); } catch (e) { /* ignore */ } }
    el.replyInterim.textContent = '';
    el.replyCard.classList.remove('listening');
    setSensor(el.btnMic, el.micState, 'off');
  }

  function restartMicIfOn() {
    if (state.micOn) { stopMic(); startMic(); }
  }

  // =====================================================================
  // LOCATION
  // =====================================================================
  // Lightweight offline region bounds -> suggested voice / caption language.
  var REGIONS = [
    { name: 'Karnataka, India',  lang: 'kn-IN', box: [11.5, 18.5, 74.0, 78.6] },
    { name: 'Tamil Nadu, India', lang: 'ta-IN', box: [8.0, 13.6, 76.2, 80.4] },
    { name: 'Kerala, India',     lang: 'ml-IN', box: [8.2, 12.8, 74.8, 77.4] },
    { name: 'Telangana / Andhra Pradesh, India', lang: 'te-IN', box: [12.6, 19.9, 76.7, 84.8] },
    { name: 'Maharashtra, India', lang: 'mr-IN', box: [15.6, 22.1, 72.6, 80.9] },
    { name: 'West Bengal, India', lang: 'bn-IN', box: [21.5, 27.3, 85.8, 89.9] },
    { name: 'Gujarat, India',    lang: 'gu-IN', box: [20.1, 24.7, 68.1, 74.5] },
    { name: 'North India',       lang: 'hi-IN', box: [21.0, 33.0, 72.5, 88.0] },
    { name: 'India',             lang: 'en-IN', box: [6.0, 37.1, 68.0, 97.5] },
    { name: 'United Kingdom',    lang: 'en-GB', box: [49.8, 60.9, -8.7, 1.8] },
    { name: 'Spain',             lang: 'es-ES', box: [36.0, 43.8, -9.4, 3.4] },
    { name: 'France',            lang: 'fr-FR', box: [42.3, 51.1, -4.8, 8.2] },
    { name: 'Germany',           lang: 'de-DE', box: [47.3, 55.1, 5.9, 15.0] },
    { name: 'Italy',             lang: 'it-IT', box: [36.6, 47.1, 6.6, 18.5] },
    { name: 'Europe',            lang: 'en-GB', box: [34.0, 71.0, -25.0, 45.0] },
    { name: 'United States',     lang: 'en-US', box: [24.4, 49.4, -125.0, -66.9] },
    { name: 'Alaska, US',        lang: 'en-US', box: [51.0, 71.5, -180.0, -129.9] },
    { name: 'Hawaii, US',        lang: 'en-US', box: [18.9, 22.3, -160.3, -154.8] }
  ];
  // Indian state names (from reverse geocoding) -> language, overrides the box guess.
  var STATE_LANG = {
    'karnataka': 'kn-IN', 'tamil nadu': 'ta-IN', 'kerala': 'ml-IN', 'telangana': 'te-IN', 'andhra pradesh': 'te-IN',
    'maharashtra': 'mr-IN', 'west bengal': 'bn-IN', 'gujarat': 'gu-IN', 'punjab': 'pa-IN',
    'uttar pradesh': 'hi-IN', 'madhya pradesh': 'hi-IN', 'bihar': 'hi-IN', 'rajasthan': 'hi-IN', 'delhi': 'hi-IN',
    'haryana': 'hi-IN', 'uttarakhand': 'hi-IN', 'himachal pradesh': 'hi-IN', 'jharkhand': 'hi-IN', 'chhattisgarh': 'hi-IN'
  };

  function regionFor(lat, lon) {
    for (var i = 0; i < REGIONS.length; i++) {
      var b = REGIONS[i].box;
      if (lat >= b[0] && lat <= b[1] && lon >= b[2] && lon <= b[3]) return REGIONS[i];
    }
    return null;
  }

  function ensureLangOption(lang) {
    var exists = Array.prototype.some.call(el.langSelect.options, function (o) { return o.value === lang; });
    if (!exists) {
      var o = document.createElement('option');
      o.value = lang; o.textContent = lang;
      el.langSelect.appendChild(o);
    }
  }

  function applySuggestedLang(lang, why) {
    if (!lang) return;
    ensureLangOption(lang);
    el.langSelect.value = lang;
    // Captions follow the region. Spoken output keeps its own language, so the
    // voice always matches the words; suggest switching if a translation exists.
    var canSpeak = OUT_LANGS.some(function (o) { return o !== 'en' && baseLang(o) === baseLang(lang); });
    var voiceNote = baseLang(state.outLang) === baseLang(lang) ? ''
      : canSpeak ? 'Tip: choose ' + langName(lang) + ' next to Spoken Output to speak your signs in it.' : '';
    el.locInfo.textContent = (why ? 'You are in ' + why + '. ' : '') + 'Suggested language: ' + langName(lang) + '. ' + voiceNote;
    saveSettings();
    restartMicIfOn();
  }

  function langName(lang) {
    var opt = Array.prototype.filter.call(el.langSelect.options, function (o) { return o.value === lang; })[0];
    return opt ? opt.textContent : lang;
  }

  function setSOSArmed(armed) {
    el.btnSOS.classList.toggle('armed', armed);
    el.sosState.textContent = armed ? 'Your location will be included' : 'Turn on Location to include where you are';
  }

  function locationLabel() {
    var L = state.location;
    if (!L) return '';
    return L.address || (L.region ? L.region : '');
  }

  function startLocation() {
    primeSpeech();
    if (!('geolocation' in navigator)) {
      setSensor(el.btnLocation, el.locState, 'error', 'Unavailable');
      el.locInfo.textContent = 'Location is not available in this browser. Everything else still works.';
      return;
    }
    if (state.locBusy) return;
    state.locBusy = true;
    var token = ++state.geoToken;
    setSensor(el.btnLocation, el.locState, 'busy', '…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (token !== state.geoToken) return; // STOP ALL pressed meanwhile
      state.locBusy = false;
      var lat = pos.coords.latitude, lon = pos.coords.longitude;
      var region = regionFor(lat, lon);
      state.location = { lat: lat, lon: lon, accuracy: pos.coords.accuracy, region: region ? region.name : '', address: '' };
      state.locOn = true;
      setSensor(el.btnLocation, el.locState, 'on');
      setSOSArmed(true);
      if (region) applySuggestedLang(region.lang, region.name);
      else el.locInfo.textContent = 'Location is on. Finding your area…';
      reverseGeocode(lat, lon, token);
    }, function (err) {
      if (token !== state.geoToken) return;
      state.locBusy = false;
      state.locOn = false;
      setSOSArmed(false);
      var denied = err && err.code === 1;
      setSensor(el.btnLocation, el.locState, 'error', denied ? 'Blocked' : 'Off');
      el.locInfo.textContent = denied ? 'Location access is blocked. Allow it in your browser settings so SOS can say where you are.'
        : 'Your location could not be found right now. Everything else still works.';
      notice(el.locInfo.textContent, true);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  // Optional, non-blocking address lookup. Failure just keeps the coordinates.
  function reverseGeocode(lat, lon, token) {
    if (!window.fetch) return;
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 7000);
    var url = NOMINATIM + '?format=jsonv2&zoom=16&addressdetails=1&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon) +
      '&accept-language=' + encodeURIComponent((navigator.language || 'en').split(',')[0]);
    fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        clearTimeout(timer);
        if (token !== state.geoToken || !state.location || !data || !data.address) return;
        var a = data.address;
        var parts = [a.road, a.neighbourhood || a.suburb || a.village || a.town, a.city || a.county || a.state_district, a.state]
          .filter(function (p, i, arr) { return p && arr.indexOf(p) === i; });
        state.location.address = parts.slice(0, 4).join(', ');
        var stateLang = a.state && STATE_LANG[String(a.state).toLowerCase()];
        if (stateLang && stateLang !== el.langSelect.value) applySuggestedLang(stateLang, a.state);
        el.locInfo.textContent += ' Near ' + state.location.address + '.';
      })
      .catch(function () {
        clearTimeout(timer);
        if (token !== state.geoToken || !state.location) return;
        if (!state.location.region) {
          el.locInfo.textContent = 'Location is on. SOS will say your map coordinates.';
        }
      });
  }

  function stopLocation() {
    state.geoToken++;
    state.locBusy = false;
    state.locOn = false;
    state.location = null;
    setSOSArmed(false);
    setSensor(el.btnLocation, el.locState, 'off');
    el.locInfo.textContent = 'Turn on Location and we\'ll suggest a voice for your area.';
  }

  function speakSOS() {
    primeSpeech();
    var lang = state.outLang;
    var head = A.localizeText('Emergency, I need help.', lang);
    var L1 = head.lang; // keep every part in one language so the voice matches
    var tr = function (t) { var p = A.localizeText(t, L1); return p.text; };
    var msg = head.text;
    if (state.locOn && state.location) {
      var L = state.location;
      var label = locationLabel();
      if (label) msg += ' ' + tr('I am near') + ' ' + label + '.';
      msg += ' ' + tr('My latitude is') + ' ' + L.lat.toFixed(5) + ', ' + tr('longitude') + ' ' + L.lon.toFixed(5) + '.';
    } else {
      notice('Tip: turn on Location so SOS can also say where you are.', true, 8000);
      el.btnLocation.classList.add('attention');
      setTimeout(function () { el.btnLocation.classList.remove('attention'); }, 4000);
    }
    say({ text: msg, lang: L1 });
  }

  // =====================================================================
  // STOP ALL
  // =====================================================================
  function stopAll(quiet) {
    state.capturing = false;
    stopCamera();
    stopMic();
    V.stop();
    el.spokenCard.classList.remove('speaking');
    stopLocation();
    el.captureBar.style.width = '0%';
    el.btnCapture.disabled = false;
    if (!quiet) notice('Stopped. Camera, mic and location are off.', false, 3500);
  }

  // =====================================================================
  // TEACH ANY SIGN
  // =====================================================================
  function setCaptureProgress(p) {
    var pct = Math.round(p * 100);
    el.captureBar.style.width = pct + '%';
    el.captureProgress.setAttribute('aria-valuenow', String(pct));
  }

  function waitForNewFrame(lastId, timeoutMs) {
    var start = performance.now();
    return new Promise(function (resolve) {
      (function check() {
        if (state.frameId !== lastId || performance.now() - start > timeoutMs || !state.capturing) return resolve();
        setTimeout(check, 16);
      })();
    });
  }

  /** opts: { phrase, bookId, word } (from the Sign Book) or nothing (uses the Teach panel). */
  function captureSign(opts) {
    opts = opts || {};
    var phrase = (opts.phrase || el.teachPhrase.value).trim();
    var bookId = opts.bookId || (state.pendingTrain && state.pendingTrain.phrase === phrase ? state.pendingTrain.id : '');
    if (!phrase) { el.captureStatus.textContent = 'Type the phrase this sign should speak first.'; el.teachPhrase.focus(); return; }
    if (!state.camOn) { el.captureStatus.textContent = 'Turn on the camera first, then tap Capture sign.'; return; }
    if (!state.landmarker) { el.captureStatus.textContent = 'Still getting ready. Try again in a moment.'; return; }
    closeDrawer(); // show the camera while capturing
    primeSpeech();
    state.capturing = true;
    el.btnCapture.disabled = true;
    setCaptureProgress(0);
    var N = T.SAMPLES_PER_SIGN;
    var label = opts.word || phrase;

    (async function () {
      for (var c = 3; c > 0; c--) {
        if (!state.capturing) return;
        stageMsg((opts.word ? opts.word + ': get ready… ' : 'Get ready… ') + c);
        await sleep(700);
      }
      var samples = [], handCount = 0, deadline = performance.now() + 6000, lastFrame = state.frameId;
      while (samples.length < N && performance.now() < deadline && state.capturing) {
        await waitForNewFrame(lastFrame, 200);
        lastFrame = state.frameId;
        var hands = state.hands;
        if (!hands.length) { stageMsg('Show your hand to the camera'); continue; }
        var count = Math.min(hands.length, 2);
        if (!handCount) handCount = count;
        if (count !== handCount) continue; // keep all samples 1-hand or all 2-hand
        samples.push(G.vectorize(hands, state.aspect));
        setCaptureProgress(samples.length / N);
        stageMsg('Hold still… ' + Math.round(samples.length / N * 100) + '%');
        await sleep(90); // ~10 samples over ~1 second
      }
      var cancelled = !state.capturing;
      state.capturing = false;
      stageMsg('');
      el.btnCapture.disabled = false;
      resetDetection();
      if (cancelled) { setCaptureProgress(0); el.captureStatus.textContent = 'Capture cancelled.'; return; }
      if (samples.length < N) {
        setCaptureProgress(0);
        el.captureStatus.textContent = 'That didn\'t work. Keep your hands inside the camera view and try again.';
        notice('Capture didn\'t finish. Keep your hands in view and try again.', true);
        return;
      }
      try {
        var result = T.add(phrase, handCount, samples, { bookId: bookId });
        state.pendingTrain = null;
        el.captureStatus.textContent = 'Saved “' + label + '”. Show the sign any time to hear it.' + (result.stored ? '' : ' This browser can\'t store it after you close the page, so use Export to keep it.');
        notice('Saved “' + label + '”. Your AI now knows your version of this sign.', false, 4000);
        if (!opts.phrase) el.teachPhrase.value = '';
        renderCustomList();
        window.dispatchEvent(new CustomEvent('ala:trained', { detail: { bookId: bookId } }));
      } catch (e) {
        el.captureStatus.textContent = 'Could not save this sign: ' + e.message;
      }
    })();
  }

  /** Train a Sign Book entry: open the translator, camera on, then capture 10 frames. */
  function trainFromBook(entry) {
    if (!entry) return;
    endPractice();
    var phrase = entry.naturalSpeech.en;
    state.pendingTrain = { id: entry.id, phrase: phrase };
    el.teachPhrase.value = phrase;
    showApp(true);
    var go = function () {
      if (!state.camOn || !state.landmarker) return false;
      captureSign({ phrase: phrase, bookId: entry.id, word: entry.word });
      return true;
    };
    var start = function () {
      var tries = 0;
      (function wait() {
        if (go()) return;
        if (++tries > 80) { notice('The camera is not ready yet. Open Teach Any Sign and tap Capture sign.', true); return; }
        setTimeout(wait, 250);
      })();
    };
    if (state.camOn) start(); else startCamera().then(start);
  }

  function renderCustomList() {
    var items = T.list();
    el.customCount.textContent = String(items.length);
    el.customList.innerHTML = '';
    if (!items.length) {
      var li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No signs yet. Teach one above.';
      el.customList.appendChild(li);
      return;
    }
    items.forEach(function (s) {
      var li = document.createElement('li');
      var info = document.createElement('div');
      info.className = 'info';
      var ph = document.createElement('span');
      ph.className = 'phrase';
      ph.textContent = s.phrase; // textContent: imported packs can never inject markup
      var meta = document.createElement('span');
      meta.className = 'meta';
      var entry = s.bookId && B.byId(s.bookId);
      meta.textContent = (s.hands === 2 ? 'Two hands' : 'One hand') + (entry ? ' · Sign Book: ' + entry.word : '');
      info.appendChild(ph);
      info.appendChild(meta);
      var test = document.createElement('button');
      test.type = 'button';
      test.textContent = 'Play';
      test.setAttribute('aria-label', 'Play ' + s.phrase);
      test.addEventListener('click', function () {
        primeSpeech();
        say(phraseForToken({ gloss: A.glossOf(s.phrase), text: s.phrase, custom: true, bookId: s.bookId }));
      });
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = 'Delete';
      del.setAttribute('aria-label', 'Delete sign ' + s.phrase);
      del.addEventListener('click', function () {
        if (del.dataset.confirm === '1') { T.remove(s.id); renderCustomList(); window.dispatchEvent(new CustomEvent('ala:trained', { detail: {} })); return; }
        del.dataset.confirm = '1';
        del.textContent = 'Sure?';
        del.classList.add('confirm');
        setTimeout(function () { if (del.isConnected) { del.dataset.confirm = ''; del.textContent = 'Delete'; del.classList.remove('confirm'); } }, 3000);
      });
      li.appendChild(info);
      li.appendChild(test);
      li.appendChild(del);
      el.customList.appendChild(li);
    });
  }

  function exportSigns() {
    var items = T.list();
    if (!items.length) { notice('No custom signs to export yet.', false, 3000); return; }
    var blob = new Blob([T.exportJSON()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'all-language-ai-signs-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function importSigns(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var n = T.importJSON(String(reader.result));
        renderCustomList();
        notice('Imported ' + n + ' sign' + (n === 1 ? '' : 's') + '.', false, 4000);
      } catch (e) {
        notice('Import failed: ' + e.message, true);
      }
      el.importFile.value = '';
    };
    reader.onerror = function () { notice('Could not read that file.', true); };
    reader.readAsText(file);
  }

  // =====================================================================
  // TABS
  // =====================================================================
  var tabs = [
    { tab: el.tabQuick, panel: el.panelQuick },
    { tab: el.tabTeach, panel: el.panelTeach },
    { tab: el.tabGuide, panel: el.panelGuide },
    { tab: el.tabVoice, panel: el.panelVoice }
  ];
  function selectTab(index, focus) {
    tabs.forEach(function (t, i) {
      var on = i === index;
      t.tab.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tab.tabIndex = on ? 0 : -1;
      t.panel.hidden = !on;
    });
    if (focus) tabs[index].tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.tab.addEventListener('click', function () { selectTab(i); });
    t.tab.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); selectTab((i + 1) % tabs.length, true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); selectTab((i + tabs.length - 1) % tabs.length, true); }
      else if (e.key === 'Home') { e.preventDefault(); selectTab(0, true); }
      else if (e.key === 'End') { e.preventDefault(); selectTab(tabs.length - 1, true); }
    });
  });

  // ---------- Drawer ----------
  var drawerReturnFocus = null;
  function openDrawer(index) {
    drawerReturnFocus = document.activeElement;
    selectTab(index || 0);
    el.scrim.hidden = false;
    el.drawer.hidden = false;
    el.btnDrawerClose.focus();
  }
  function closeDrawer() {
    if (el.drawer.hidden) return;
    el.drawer.hidden = true;
    el.scrim.hidden = true;
    if (drawerReturnFocus && drawerReturnFocus.focus) drawerReturnFocus.focus();
  }
  document.querySelectorAll('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () { openDrawer(parseInt(b.dataset.open, 10)); });
  });
  el.btnDrawerClose.addEventListener('click', closeDrawer);
  el.scrim.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  function stageMsg(text) {
    el.stageMessage.textContent = text;
    el.stageMessage.hidden = !text;
  }

  // ---------- Screens ----------
  // Crossfade + glide between views (~320ms). Instant when motion is reduced.
  var SCREENS = [el.screenHome, el.screenApp, el.screenBook];
  var swapTimer = 0;
  function visibleScreen() { for (var i = 0; i < SCREENS.length; i++) if (!SCREENS[i].hidden) return SCREENS[i]; return null; }
  function swapTo(to) {
    var from = visibleScreen();
    clearTimeout(swapTimer);
    SCREENS.forEach(function (s) { s.classList.remove('is-leaving', 'is-entering'); });
    if (from === to) return;
    if (from === el.screenApp) { closeDrawer(); endPractice(); stopAll(true); } // leaving the translator switches every sensor off
    var finish = function () {
      SCREENS.forEach(function (s) { if (s !== to) { s.hidden = true; s.classList.remove('is-leaving'); } });
      to.classList.add('is-entering');
      to.hidden = false;
      window.scrollTo(0, 0);
      void to.offsetWidth; // commit the start state before transitioning
      to.classList.remove('is-entering');
      window.dispatchEvent(new CustomEvent('ala:screen', { detail: { id: to.id } }));
    };
    if (reduceMotion || !from) { finish(); return; }
    from.classList.add('is-leaving');
    swapTimer = setTimeout(finish, 160);
  }
  function showApp(push) {
    if (el.screenApp.hidden) {
      swapTo(el.screenApp);
      if (push && history.pushState) history.pushState({ screen: 'app' }, '', '#translate');
    }
  }
  function showHome() { swapTo(el.screenHome); }
  function openBook(push) {
    if (el.screenBook.hidden) {
      swapTo(el.screenBook);
      if (push && history.pushState) history.pushState({ screen: 'book' }, '', '#book');
    }
  }
  function launchTranslator() {
    primeSpeech();
    showApp(true);
    startCamera(); // one tap: open the translator and the camera together
  }
  function routeFromHash() {
    var h = location.hash;
    if (h === '#book') openBook(false);
    else if (h === '#translate') { if (el.screenApp.hidden) showApp(false); }
    else if (!el.screenHome.hidden) return;
    else showHome();
  }
  el.btnStart.addEventListener('click', launchTranslator);
  document.querySelectorAll('.js-launch').forEach(function (b) {
    b.addEventListener('click', function () {
      launchTranslator();
      var tool = b.getAttribute('data-tool');
      if (tool !== null) setTimeout(function () { openDrawer(parseInt(tool, 10)); }, 360);
    });
  });
  document.querySelectorAll('.js-book').forEach(function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); openBook(true); });
  });
  el.btnHome.addEventListener('click', function () {
    if (history.state && history.state.screen === 'app') history.back();
    else { if (location.hash) history.replaceState(null, '', location.pathname + location.search); showHome(); }
  });
  window.addEventListener('popstate', routeFromHash);
  el.btnCameraInline.addEventListener('click', function () { startCamera(); });

  // =====================================================================
  // HOME SIGN GUIDE
  // =====================================================================
  var SIGN_HINTS = {
    open_palm: 'Open palm', thumbs_up: 'Thumb up', thumbs_down: 'Thumb down', peace: 'Two fingers',
    index_up: 'Index raised', fist: 'Closed fist', ok: 'Pinched circle', call_me: 'Thumb & pinky',
    ily: 'ILY handshape', both_open: 'Both palms', namaste: 'Palms together', l_shape: 'L shape',
    three: 'Three fingers', pinky_up: 'Little finger', both_fists: 'Two fists', flat_o: 'Fingertips bunched',
    c_shape: 'C hand', flat_stop: 'Flat hand', pain: 'Index to index', help_asl: 'Fist on palm',
    wave: 'Wave', push: 'From the chin', circle_open: 'Palm circle', circle_fist: 'Fist circle', tap: 'Tap together',
    apart: 'Sweep apart', wag: 'Finger wag', beckon: 'Curl the finger', shake_fist: 'Shake the fist', nod_fist: 'Nod the fist'
  };
  var SIGN_CATS = {
    open_palm: 'greet', namaste: 'greet', ily: 'greet', l_shape: 'greet', wave: 'greet', push: 'greet', circle_open: 'greet', circle_fist: 'greet',
    thumbs_up: 'answer', thumbs_down: 'answer', ok: 'answer', index_up: 'answer', both_open: 'answer', flat_stop: 'answer', c_shape: 'answer',
    wag: 'answer', nod_fist: 'answer', apart: 'answer',
    peace: 'need', fist: 'need', call_me: 'need', three: 'need', pinky_up: 'need', both_fists: 'need', flat_o: 'need', pain: 'need',
    help_asl: 'need', tap: 'need', beckon: 'need', shake_fist: 'need'
  };
  var NEW_SIGNS = { flat_o: 1, c_shape: 1, flat_stop: 1, pain: 1, help_asl: 1, wave: 1, push: 1, circle_open: 1, circle_fist: 1, tap: 1, apart: 1, wag: 1, beckon: 1, shake_fist: 1, nod_fist: 1 };

  function renderBuiltins() {
    el.builtinList.innerHTML = '';
    if (el.homeGuide) el.homeGuide.innerHTML = '';
    G.CONVERSATION.forEach(function (s, i) {
      // Translator guide: illustration + phrase + full description.
      var li = document.createElement('li');
      li.innerHTML = H.forBuiltin(s.id); // static markup generated by hand-svg.js, no user data
      var body = document.createElement('div');
      var word = document.createElement('span');
      word.className = 'sign-word';
      word.textContent = s.text;
      var how = document.createElement('span');
      how.className = 'sign-how';
      how.textContent = s.how + (s.motion ? ' (moving sign)' : '');
      body.appendChild(word);
      body.appendChild(how);
      li.appendChild(body);
      el.builtinList.appendChild(li);

      // Home guide card: tap to hear it.
      if (!el.homeGuide) return;
      var card = document.createElement('li');
      card.className = 'sign-card';
      card.setAttribute('data-cat', SIGN_CATS[s.id] || 'need');
      if (s.motion) card.setAttribute('data-motion', '1');
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--d', ((i % 5) * 0.05) + 's');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sign-btn';
      btn.title = s.how;
      btn.setAttribute('aria-label', 'Hear "' + s.text + '". Sign: ' + s.how);
      btn.innerHTML = H.forBuiltin(s.id) + '<span class="sign-play" aria-hidden="true"><svg class="ico"><use href="#i-speaker"/></svg></span>' +
        (NEW_SIGNS[s.id] ? '<span class="sign-new" aria-hidden="true">' + (s.motion ? 'Moving' : 'New') + '</span>' : '');
      var phrase = document.createElement('span');
      phrase.className = 'sign-phrase';
      phrase.textContent = s.text;
      var hint = document.createElement('span');
      hint.className = 'sign-hint';
      hint.textContent = SIGN_HINTS[s.id] || s.name;
      btn.appendChild(phrase);
      btn.appendChild(hint);
      btn.addEventListener('click', function () { previewSign(btn, s); });
      card.appendChild(btn);
      el.homeGuide.appendChild(card);
    });
  }

  var playingCard = null;
  function previewSign(btn, sign) {
    primeSpeech();
    if (playingCard) playingCard.classList.remove('playing');
    playingCard = btn;
    btn.classList.add('playing');
    var clear = function () { btn.classList.remove('playing'); if (playingCard === btn) playingCard = null; };
    var guard = setTimeout(clear, 8000);
    say(phraseForToken(tokenFor(sign)), { end: function () { clearTimeout(guard); clear(); } }, { log: false });
  }

  function initFilters() {
    var buttons = document.querySelectorAll('.guide .filter');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        el.homeGuide.querySelectorAll('.sign-card').forEach(function (c) {
          var show = f === 'all' || (f === 'motion' ? c.hasAttribute('data-motion') : c.getAttribute('data-cat') === f);
          c.classList.toggle('is-hidden', !show);
          if (show) c.classList.add('in');
        });
      });
    });
  }

  // ---------- Home: sticky header, smooth anchors, scroll reveals ----------
  function initHome() {
    initFilters();

    document.querySelectorAll('[data-scroll]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var target = document.getElementById(a.getAttribute('data-scroll'));
        if (!target) return;
        e.preventDefault(); // no hash change: keeps Back reserved for the translator
        if (a.getAttribute('data-scroll') === 'top') { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      });
    });

    var items = document.querySelectorAll('[data-reveal]');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (n) { n.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (n) { io.observe(n); });
  }

  // =====================================================================
  // VOICE SETTINGS
  // =====================================================================
  function renderVoiceTier(ev) {
    var s = V.settings();
    el.toneGroup.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tone') === s.preset ? 'true' : 'false'); });
    el.tierGroup.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tier') === s.tier ? 'true' : 'false'); });
    el.neuralPanel.hidden = s.tier !== 'neural';
    if (s.tier === 'api') el.byokPanel.open = true;
    var pct = Math.round((s.neural === 'ready' ? 1 : s.neuralProgress || 0) * 100);
    el.neuralBar.style.width = pct + '%';
    if (s.neural === 'loading') {
      el.neuralStatus.textContent = ev && ev.totalMB ? 'Downloading the studio voice… ' + ev.loadedMB.toFixed(0) + ' of ' + ev.totalMB.toFixed(0) + ' MB. Keep using the app; the natural voice speaks until it is ready.'
        : 'Getting the studio voice ready… The natural voice speaks until then.';
    } else if (s.neural === 'ready') {
      el.neuralStatus.textContent = 'Studio voice ready. It runs on this device and is saved for next time. English only; other languages use the natural voice.';
    } else if (s.neural === 'failed') {
      el.neuralStatus.textContent = (ev && ev.message) || 'The studio voice is not available here. Using the natural device voice.';
    }
  }
  function initVoiceSettings() {
    V.PERSONAS.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id; o.textContent = p.label;
      el.personaSelect.appendChild(o);
    });
    var s = V.settings();
    el.personaSelect.value = s.persona;
    el.rateRange.value = String(s.rate);
    el.rateValue.textContent = parseFloat(el.rateRange.value).toFixed(2) + 'x';
    el.byokProvider.value = s.api.provider;
    el.byokVoice.value = s.api.voice;
    if (s.api.hasKey) el.byokKey.placeholder = 'Saved. Paste a new key to replace it.';
    renderVoiceTier();

    el.toneGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tone]');
      if (!b) return;
      V.setPreset(b.getAttribute('data-tone'));
      el.rateRange.value = String(V.settings().rate);
      el.rateValue.textContent = parseFloat(el.rateRange.value).toFixed(2) + 'x';
      previewVoice();
    });
    el.tierGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tier]');
      if (!b) return;
      var t = b.getAttribute('data-tier');
      primeSpeech();
      if (t === 'api' && !V.settings().api.hasKey) { el.byokPanel.open = true; el.byokKey.focus(); }
      V.setTier(t);
    });
    el.personaSelect.addEventListener('change', function () { V.setPersona(el.personaSelect.value); previewVoice(); });
    el.btnByokSave.addEventListener('click', function () {
      var key = el.byokKey.value.trim();
      if (!key && !V.settings().api.hasKey) { notice('Paste your API key first.', true, 3000); el.byokKey.focus(); return; }
      if (key) V.setApi({ provider: el.byokProvider.value, key: key, voice: el.byokVoice.value });
      el.byokKey.value = '';
      el.byokKey.placeholder = 'Saved. Paste a new key to replace it.';
      V.setTier('api');
      notice('Key saved in this browser. The studio API voice is on.', false, 4000);
    });
    el.btnByokForget.addEventListener('click', function () {
      V.clearApi();
      el.byokKey.value = '';
      el.byokKey.placeholder = 'Paste your key';
      notice('Key removed from this browser.', false, 3000);
    });
  }

  var PREVIEW = {
    en: 'Hello. This is how your signs will sound: calm, warm and clear.',
    hi: 'नमस्ते, आपके संकेत ऐसे सुनाई देंगे।', kn: 'ನಮಸ್ಕಾರ, ನಿಮ್ಮ ಸಂಕೇತಗಳು ಹೀಗೆ ಕೇಳಿಸುತ್ತವೆ.', ta: 'வணக்கம், உங்கள் சைகைகள் இப்படிக் கேட்கும்.',
    te: 'నమస్కారం, మీ సంకేతాలు ఇలా వినిపిస్తాయి.', mr: 'नमस्कार, तुमचे संकेत असे ऐकू येतील.', bn: 'নমস্কার, আপনার সংকেত এভাবে শোনা যাবে।',
    ml: 'നമസ്കാരം, നിങ്ങളുടെ ആംഗ്യങ്ങൾ ഇങ്ങനെ കേൾക്കും.', es: 'Hola. Así sonarán tus señas: con calma y claridad.'
  };
  function previewVoice() {
    primeSpeech();
    var b = baseLang(state.outLang);
    say({ text: PREVIEW[b] || PREVIEW.en, lang: PREVIEW[b] ? state.outLang : 'en' }, null, { log: false });
  }

  // =====================================================================
  // WIRING
  // =====================================================================
  el.btnCamera.addEventListener('click', function () { if (state.camOn) stopCamera(); else startCamera(); });
  el.btnFlip.addEventListener('click', flipCamera);
  el.btnMic.addEventListener('click', function () { if (state.micOn) stopMic(); else startMic(); });
  el.btnLocation.addEventListener('click', function () { if (state.locOn || state.locBusy) stopLocation(); else startLocation(); });
  el.btnStopAll.addEventListener('click', function () { closeDrawer(); stopAll(false); });

  el.video.addEventListener('loadedmetadata', updateStageSize);
  el.video.addEventListener('resize', updateStageSize);

  el.modeConv.addEventListener('click', function () { endPractice(); setDetectMode('conv'); });
  el.modeSpell.addEventListener('click', function () { endPractice(); setDetectMode('spell'); });
  el.spellLetters.addEventListener('click', function () { setSpellNumbers(false); });
  el.spellNumbers.addEventListener('click', function () { setSpellNumbers(true); });
  el.btnSpellSpace.addEventListener('click', spellSpace);
  el.btnSpellBack.addEventListener('click', spellBack);
  el.btnSpellClear.addEventListener('click', function () { state.spellBuf = ''; renderSpell(); });
  el.btnSpellSpeak.addEventListener('click', speakSpelled);
  el.btnPracticeExit.addEventListener('click', endPractice);
  el.btnConvoClear.addEventListener('click', function () { state.convo = []; renderConvo(); el.smartReplies.hidden = true; });

  el.btnSpeakAll.addEventListener('click', function () {
    primeSpeech();
    if (!state.sentence.length) { notice('Nothing here yet. Sign something first.', false, 3000); return; }
    say(A.smooth(state.sentence, state.outLang, state.phrasing));
  });
  el.btnRepeat.addEventListener('click', function () {
    primeSpeech();
    if (state.lastSpoken) say(state.lastSpoken, null, { log: false });
    else notice('Nothing has been spoken yet.', false, 3000);
  });
  el.btnClear.addEventListener('click', function () { state.sentence = []; state.lastSign = null; renderSentence(); });
  el.modeAuto.addEventListener('click', function () { setMode(true); });
  el.modeSentence.addEventListener('click', function () { setMode(false); });
  el.phraseNatural.addEventListener('click', function () { setPhrasing('natural'); });
  el.phraseExact.addEventListener('click', function () { setPhrasing('exact'); });

  el.voiceSelect.addEventListener('change', function () { state.userPickedVoice = true; saveSettings(); });
  el.outLangSelect.addEventListener('change', function () {
    state.outLang = OUT_LANGS.indexOf(el.outLangSelect.value) >= 0 ? el.outLangSelect.value : 'en';
    state.userPickedVoice = false; // follow the new language with its best voice
    pickVoiceForLang(state.outLang !== 'en' ? state.outLang : englishTag());
    saveSettings();
    if (state.lastSpoken && state.sentence.length) {
      var last = state.sentence[state.sentence.length - 1];
      setText(el.spokenText, phraseForToken(last).text, false);
    }
    previewVoice();
  });
  var btnPreviewVoice = $('btnPreviewVoice');
  if (btnPreviewVoice) btnPreviewVoice.addEventListener('click', previewVoice);
  el.rateRange.addEventListener('input', function () {
    el.rateValue.textContent = parseFloat(el.rateRange.value).toFixed(2) + 'x';
  });
  el.rateRange.addEventListener('change', function () { V.setRate(el.rateRange.value); });
  el.langSelect.addEventListener('change', function () {
    if (!state.userPickedVoice && state.outLang === 'en') pickVoiceForLang(englishTag());
    saveSettings();
    restartMicIfOn();
  });

  el.btnCapture.addEventListener('click', function () { captureSign(); });
  el.teachPhrase.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); captureSign(); } });
  el.btnExport.addEventListener('click', exportSigns);
  el.btnImport.addEventListener('click', function () { el.importFile.click(); });
  el.importFile.addEventListener('change', function () { importSigns(el.importFile.files && el.importFile.files[0]); });

  el.quickGrid.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn || !el.quickGrid.contains(btn)) return;
    primeSpeech();
    if (btn === el.btnSOS) { speakSOS(); return; }
    if (btn.dataset.say) speak(btn.dataset.say);
  });

  // Release the camera when the page is closed or hidden for good.
  window.addEventListener('pagehide', function () { stopStream(); stopMic(); });

  // Public hooks for the Sign Book (sign-book.js).
  window.ALAApp = {
    openBook: openBook,
    showHome: function () {
      if (location.hash) history.pushState(null, '', location.pathname + location.search);
      showHome();
    },
    launchTranslator: launchTranslator,
    startPractice: startPractice,
    trainFromBook: trainFromBook,
    learned: learnedMap,
    outLang: function () { return state.outLang; },
    /** Speaks a Sign Book phrase row in a given language code (en, hi, kn, ta, te, es). */
    speakRow: function (row, code, hooks) {
      primeSpeech();
      var map = { en: 'en', hi: 'hi-IN', kn: 'kn-IN', ta: 'ta-IN', te: 'te-IN', es: 'es-ES' };
      say(A.pick(row, map[code] || 'en'), hooks, { log: false });
    }
  };

  // ---------- Init ----------
  (function init() {
    var s = loadSettings();
    if (s.lang) { ensureLangOption(s.lang); el.langSelect.value = s.lang; }
    else {
      var nav = (navigator.language || '').replace('_', '-');
      var match = Array.prototype.filter.call(el.langSelect.options, function (o) { return o.value.toLowerCase() === nav.toLowerCase(); })[0];
      if (match) el.langSelect.value = match.value;
    }
    if (OUT_LANGS.indexOf(s.outLang) >= 0) state.outLang = s.outLang;
    el.outLangSelect.value = state.outLang;
    setMode(s.autoSpeak !== false);
    setPhrasing(s.phrasing === 'exact' ? 'exact' : 'natural');
    renderSentence();
    renderBuiltins();
    initHome();
    renderCustomList();
    renderConvo();
    renderSpell();
    initVoiceSettings();
    setSOSArmed(false);
    if (!SR) {
      el.micNotice.textContent = 'Live captions don\'t work in this browser. Try Chrome, Edge or Safari.';
      el.micNotice.hidden = false;
    }
    populateVoices();
    if (V.hasTTS) {
      setTimeout(function () {
        if (!V.getVoices().length && el.voiceSelect.options[0]) el.voiceSelect.options[0].textContent = 'Device default voice';
      }, 2500);
    }
    if (!window.isSecureContext) {
      notice('Open this page with https:// so the camera and mic can work.', true, 12000);
    }
    if (location.hash === '#book') openBook(false);
    else if (location.hash === '#translate') showApp(false);
  })();
})();
