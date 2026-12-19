/*
 * ALL-LANGUAGE-AI — app.js
 * Sensor lifecycle (Camera, Mic, Location, STOP ALL), MediaPipe runner,
 * text-to-speech / speech-to-text, sentence builder, SOS and tab state.
 * Classic script (defer). MediaPipe is loaded with a dynamic import().
 * The only audio this app ever makes is intentional spoken TTS output.
 */
(function () {
  'use strict';

  var G = window.ALAGestures;
  var T = window.ALATrainer;

  // ---------- Constants ----------
  var MP_VERSION = '0.10.14';
  var MP_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VERSION;
  var MP_ESM = MP_BASE + '/vision_bundle.mjs';
  var MP_WASM = MP_BASE + '/wasm';
  var MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';
  var SETTINGS_KEY = 'ala_settings_v1';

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
    screenHome: $('screenHome'), screenApp: $('screenApp'), btnStart: $('btnStart'), btnHome: $('btnHome'),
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
    spokenCard: $('spokenCard'), replyCard: $('replyCard'), homeGuide: $('homeGuide'), siteHeader: $('siteHeader')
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
    autoSpeak: true, sentence: [], lastSpoken: '',
    voices: [], userPickedVoice: false, speechPrimed: false,
    capturing: false,
    outLang: 'en' // language signs and quick phrases are spoken in
  };
  var OUT_LANGS = ['en', 'hi-IN', 'kn-IN', 'ta-IN', 'te-IN', 'ml-IN', 'mr-IN', 'bn-IN'];
  function baseLang(tag) { return String(tag || '').toLowerCase().split(/[-_]/)[0]; }
  function outText(text) {
    return window.ALAPhrases ? window.ALAPhrases.translate(text, state.outLang) : text;
  }
  var stabilizer = new G.Stabilizer(G.HOLD_MS, G.COOLDOWN_MS);
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var hasTTS = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';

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

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        rate: parseFloat(el.rateRange.value),
        autoSpeak: state.autoSpeak,
        voiceURI: state.userPickedVoice ? el.voiceSelect.value : '',
        lang: el.langSelect.value,
        outLang: state.outLang
      }));
    } catch (e) { /* storage blocked: settings stay for this visit only */ }
  }

  // =====================================================================
  // TEXT TO SPEECH
  // =====================================================================
  // Mobile browsers only allow speech after a user gesture. A silent,
  // zero-volume utterance on the first tap unlocks later automatic speech.
  function primeSpeech() {
    if (!hasTTS || state.speechPrimed) return;
    try {
      var u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      window.speechSynthesis.speak(u);
      state.speechPrimed = true;
    } catch (e) { /* ignore */ }
  }

  function selectedVoice() {
    var uri = el.voiceSelect.value;
    for (var i = 0; i < state.voices.length; i++) if (state.voices[i].voiceURI === uri) return state.voices[i];
    return null;
  }

  var currentUtterance = null;

  // Long text is split into sentence-sized chunks: some engines (Chrome's
  // online voices) stop speaking after about 15 seconds of a single utterance.
  function splitSpeech(text) {
    var parts = text.match(/[^.!?।]+[.!?।]*\s*/g) || [text], out = [], buf = '';
    parts.forEach(function (p) {
      if ((buf + p).length > 180 && buf) { out.push(buf.trim()); buf = ''; }
      buf += p;
    });
    if (buf.trim()) out.push(buf.trim());
    return out.length ? out : [text];
  }

  /** Speaks text aloud. hooks.start / hooks.end are optional callbacks. */
  function speak(text, hooks) {
    text = String(text || '').trim();
    if (!text) return;
    hooks = hooks || {};
    state.lastSpoken = text;
    var said = outText(text);
    setText(el.spokenText, said, false);
    stopOnlineVoice();
    var outLang = state.outLang;
    var rate = parseFloat(el.rateRange.value) || 1;
    // No device voice for the chosen Indian language (common on Chrome for
    // Windows): use the online voice so the words are still said aloud.
    if (outLang !== 'en' && !voiceForOut(outLang)) {
      speakOnline(said, outLang, rate, hooks);
      return;
    }
    if (!hasTTS) {
      notice('This browser cannot speak aloud (no speech synthesis). Text is shown on screen.', true);
      if (hooks.end) hooks.end();
      return;
    }
    var synth = window.speechSynthesis;
    synth.cancel();
    var token = {};
    currentUtterance = token;
    var v = outLang !== 'en' ? voiceForOut(outLang) : selectedVoice();
    var chunks = splitSpeech(said);
    var ended = false;
    var finish = function () {
      if (ended) return;
      ended = true;
      if (currentUtterance === token) el.spokenCard.classList.remove('speaking');
      if (hooks.end) hooks.end();
    };
    var utts = chunks.map(function (chunk, i) {
      var u = new SpeechSynthesisUtterance(chunk);
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = outLang !== 'en' ? outLang : el.langSelect.value; }
      u.rate = rate;
      u.pitch = 1;
      u.volume = 1;
      if (i === 0) u.onstart = function () {
        if (currentUtterance === token) el.spokenCard.classList.add('speaking');
        if (hooks.start) hooks.start();
      };
      if (i === chunks.length - 1) u.onend = finish;
      u.onerror = function (e) { if (i === chunks.length - 1 || (e && e.error !== 'interrupted')) finish(); };
      return u;
    });
    // Safety net: some engines never fire events (no voices installed).
    setTimeout(function () { if (!synth.speaking && !synth.pending) finish(); }, 2500 + text.length * 120);
    // Some engines drop an utterance queued in the same tick as cancel().
    setTimeout(function () { utts.forEach(function (u) { synth.speak(u); }); }, 30);
  }

  // Ranks installed voices so the most natural-sounding one is chosen first.
  // Edge "Online (Natural)", Google, Apple Premium/Enhanced and Siri voices
  // sound far more human than the old built-in desktop voices.
  function voiceScore(v) {
    var n = (v.name || '').toLowerCase(), s = 0;
    if (/natural|neural/.test(n)) s += 60;
    if (/google/.test(n)) s += 40;
    if (/premium|enhanced|siri/.test(n)) s += 35;
    if (/\b(aria|jenny|guy|neerja|prabhat|swara|madhur|sapna|gagan|samantha|rishi|veena|lekha|daniel|karen|moira)\b/.test(n)) s += 8;
    if (/espeak|compact|novelty|robot|zarvox|whisper|bells|boing|bubbles|cellos|trinoids|albert|jester|organ|superstar|wobble|bad news|good news|hysterical|deranged|pipe/.test(n)) s -= 80;
    if (!v.localService) s += 4;
    if (v['default']) s += 1;
    return s;
  }
  function isNatural(v) { return voiceScore(v) >= 35; }

  function populateVoices() {
    if (!hasTTS) {
      el.voiceSelect.innerHTML = '';
      var o = document.createElement('option');
      o.value = ''; o.textContent = 'Speech not supported in this browser';
      el.voiceSelect.appendChild(o);
      el.voiceSelect.disabled = true;
      return;
    }
    var voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return;
    var previous = el.voiceSelect.value;
    state.voices = voices.slice().sort(function (a, b) {
      return (a.lang || '').localeCompare(b.lang || '') || a.name.localeCompare(b.name);
    });
    el.voiceSelect.innerHTML = '';
    state.voices.forEach(function (v) {
      var o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = (isNatural(v) ? 'Natural · ' : '') + v.name + ' — ' + v.lang;
      el.voiceSelect.appendChild(o);
    });
    var saved = loadSettings().voiceURI;
    if (previous && hasVoice(previous)) {
      el.voiceSelect.value = previous;
    } else if (saved && hasVoice(saved)) {
      el.voiceSelect.value = saved;
      state.userPickedVoice = true;
    } else {
      pickVoiceForLang(state.outLang !== 'en' ? state.outLang : (el.langSelect.value || navigator.language || 'en-IN'));
    }
  }
  function hasVoice(uri) { return state.voices.some(function (v) { return v.voiceURI === uri; }); }

  /** Device voice to use for a non-English output language, or null. */
  function voiceForOut(lang) {
    if (!hasTTS) return null;
    var v = selectedVoice();
    if (v && baseLang(v.lang) === baseLang(lang)) return v;
    return bestVoiceFor(lang);
  }

  // ---------- Online voice (fallback for languages the device can't speak) ----------
  var currentAudio = null;
  var onlineVoiceTold = {};
  function stopOnlineVoice() {
    if (!currentAudio) return;
    var a = currentAudio;
    currentAudio = null;
    a.onended = a.onerror = null;
    try { a.pause(); } catch (e) { /* ignore */ }
  }
  // The online voice accepts about 200 characters per request.
  function splitShort(text) {
    var out = [];
    splitSpeech(text).forEach(function (chunk) {
      while (chunk.length > 180) {
        var cut = chunk.lastIndexOf(' ', 180);
        if (cut < 60) cut = 180;
        out.push(chunk.slice(0, cut).trim());
        chunk = chunk.slice(cut).trim();
      }
      if (chunk) out.push(chunk);
    });
    return out;
  }
  function speakOnline(text, lang, rate, hooks) {
    var chunks = splitShort(text);
    var tl = baseLang(lang);
    var started = false, done = false, i = 0;
    var finish = function () {
      if (done) return;
      done = true;
      if (currentAudio === audio) currentAudio = null;
      el.spokenCard.classList.remove('speaking');
      if (hooks.end) hooks.end();
    };
    var audio = new Audio();
    audio.preload = 'auto';
    currentAudio = audio;
    var playNext = function () {
      if (currentAudio !== audio) return;
      if (i >= chunks.length) { finish(); return; }
      audio.src = 'https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=' +
        encodeURIComponent(tl) + '&q=' + encodeURIComponent(chunks[i++]);
      audio.playbackRate = Math.max(0.6, Math.min(1.6, rate));
      var p = audio.play();
      if (p && p.catch) p.catch(function (err) { if (err && err.name !== 'AbortError') fail(); });
    };
    var fail = function () {
      if (currentAudio !== audio) return;
      warnNoVoice(lang);
      finish();
    };
    audio.onplaying = function () {
      if (started || currentAudio !== audio) return;
      started = true;
      el.spokenCard.classList.add('speaking');
      if (hooks.start) hooks.start();
      if (!onlineVoiceTold[lang]) {
        onlineVoiceTold[lang] = true;
        notice('Speaking ' + outLangName(lang) + ' with an online voice, because this device has no ' + outLangName(lang) + ' voice.', false, 6000);
      }
    };
    audio.onended = playNext;
    audio.onerror = fail;
    playNext();
  }

  var warnedNoVoice = {};
  function warnNoVoice(lang) {
    if (warnedNoVoice[lang]) return;
    warnedNoVoice[lang] = true;
    notice('Could not play the ' + outLangName(lang) + ' voice. Check your internet. Or, on Windows, open this site in Microsoft Edge, or add the language under Settings > Time & language > Speech.', true, 12000);
  }
  function outLangName(lang) {
    var opt = Array.prototype.filter.call(el.outLangSelect.options, function (o) { return o.value === lang; })[0];
    return opt ? opt.textContent.replace(/^\S+\s/, '') : lang;
  }

  /** Best installed voice for a BCP-47 tag, without changing the voice list. */
  function bestVoiceFor(lang) {
    if (!state.voices.length || !lang) return null;
    var tag = lang.toLowerCase().replace('_', '-');
    var base = tag.split('-')[0];
    var norm = function (v) { return (v.lang || '').toLowerCase().replace('_', '-'); };
    var exact = state.voices.filter(function (v) { return norm(v) === tag; });
    var same = state.voices.filter(function (v) { return norm(v).split('-')[0] === base; });
    var pool = exact.length ? exact : same;
    if (!pool.length) return null;
    return pool.slice().sort(function (a, b) { return voiceScore(b) - voiceScore(a); })[0];
  }

  /** Selects the best installed voice for a BCP-47 tag. Returns the voice or null. */
  function pickVoiceForLang(lang) {
    var best = bestVoiceFor(lang);
    if (best) el.voiceSelect.value = best.voiceURI;
    return best;
  }


  // =====================================================================
  // SENTENCE BUILDER + OUTPUT MODE
  // =====================================================================
  function renderSentence() {
    var empty = !state.sentence.length;
    el.sentenceText.textContent = empty ? 'Your signs will collect here.' : state.sentence.join(' · ');
    el.sentenceText.classList.toggle('empty', empty);
  }

  function onSignConfirmed(text) {
    state.sentence.push(text);
    if (state.sentence.length > 30) state.sentence.shift();
    renderSentence();
    if (state.autoSpeak) speak(text);
  }

  function setMode(auto) {
    state.autoSpeak = auto;
    el.modeAuto.setAttribute('aria-pressed', auto ? 'true' : 'false');
    el.modeSentence.setAttribute('aria-pressed', auto ? 'false' : 'true');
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
      console.error('[ALL-LANGUAGE-AI] model load failed', err);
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
    stabilizer.reset();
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
    var match = null, source = '';
    if (hands.length) {
      var custom = T.match(hands, state.aspect); // custom signs are checked first
      if (custom) { match = { id: 'custom:' + custom.id, text: custom.text }; source = 'MY SIGN'; }
      else {
        var b = G.classify(hands, state.aspect);
        if (b) { match = { id: b.id, text: b.text }; source = b.name; }
      }
    }
    var r = stabilizer.update(match ? match.id : null, now);
    var color = r.status === 'confirmed' ? '#FFB627' : '#F7F0E6';
    G.drawHands(ctx, hands, el.overlay.width, el.overlay.height, color);
    showDetection(match, source, r, hands.length > 0);
    if (r.fired && match) onSignConfirmed(match.text);
  }

  var lastStatusText = '';
  function showDetection(match, source, r, handVisible) {
    var status, cls = '';
    if (!state.camOn) status = 'Turn on the camera to start';
    else if (!handVisible) status = 'Show a sign to the camera';
    else if (!match) status = 'Hand found. Try a sign';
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
    el.detSource.textContent = match && source === 'MY SIGN' ? 'your sign' : '';
  }

  // =====================================================================
  // MICROPHONE (speech to text for their reply)
  // =====================================================================
  function renderReplies() {
    if (state.replies.length) setText(el.replyText, state.replies[state.replies.length - 1], false);
    else setText(el.replyText, state.micOn ? 'Listening…' : 'Turn on the mic to see what they say.', true);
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
      if ((hasTTS && window.speechSynthesis.speaking) || currentAudio) return;
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        var txt = (res[0] && res[0].transcript || '').trim();
        if (!txt) continue;
        if (res.isFinal) {
          state.replies.push(txt);
          if (state.replies.length > 20) state.replies.shift();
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
    var msg = outText('Emergency, I need help.');
    if (state.locOn && state.location) {
      var L = state.location;
      var label = locationLabel();
      if (label) msg += ' ' + outText('I am near') + ' ' + label + '.';
      msg += ' ' + outText('My latitude is') + ' ' + L.lat.toFixed(5) + ', ' + outText('longitude') + ' ' + L.lon.toFixed(5) + '.';
    } else {
      notice('Tip: turn on Location so SOS can also say where you are.', true, 8000);
      el.btnLocation.classList.add('attention');
      setTimeout(function () { el.btnLocation.classList.remove('attention'); }, 4000);
    }
    speak(msg);
  }

  // =====================================================================
  // STOP ALL
  // =====================================================================
  function stopAll(quiet) {
    state.capturing = false;
    stopCamera();
    stopMic();
    if (hasTTS) window.speechSynthesis.cancel();
    stopOnlineVoice();
    currentUtterance = null;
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

  function captureSign() {
    var phrase = el.teachPhrase.value.trim();
    if (!phrase) { el.captureStatus.textContent = 'Type the phrase this sign should speak first.'; el.teachPhrase.focus(); return; }
    if (!state.camOn) { el.captureStatus.textContent = 'Turn on the camera first, then tap Capture sign.'; return; }
    if (!state.landmarker) { el.captureStatus.textContent = 'Still getting ready. Try again in a moment.'; return; }
    closeDrawer(); // show the camera while capturing
    primeSpeech();
    state.capturing = true;
    el.btnCapture.disabled = true;
    setCaptureProgress(0);
    var N = T.SAMPLES_PER_SIGN;

    (async function () {
      for (var c = 3; c > 0; c--) {
        if (!state.capturing) return;
        stageMsg('Get ready… ' + c);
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
      stabilizer.reset();
      if (cancelled) { setCaptureProgress(0); el.captureStatus.textContent = 'Capture cancelled.'; return; }
      if (samples.length < N) {
        setCaptureProgress(0);
        el.captureStatus.textContent = 'That didn\'t work. Keep your hands inside the camera view and try again.';
        notice('Capture didn\'t finish. Keep your hands in view and try again.', true);
        return;
      }
      try {
        var result = T.add(phrase, handCount, samples);
        el.captureStatus.textContent = 'Saved “' + phrase + '”. Show the sign any time to hear it.' + (result.stored ? '' : ' This browser can\'t store it after you close the page, so use Export to keep it.');
        notice('Saved “' + phrase + '”', false, 3500);
        el.teachPhrase.value = '';
        renderCustomList();
      } catch (e) {
        el.captureStatus.textContent = 'Could not save this sign: ' + e.message;
      }
    })();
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
      meta.textContent = s.hands === 2 ? 'Two hands' : 'One hand';
      info.appendChild(ph);
      info.appendChild(meta);
      var test = document.createElement('button');
      test.type = 'button';
      test.textContent = 'Play';
      test.setAttribute('aria-label', 'Play ' + s.phrase);
      test.addEventListener('click', function () { primeSpeech(); speak(s.phrase); });
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = 'Delete';
      del.setAttribute('aria-label', 'Delete sign ' + s.phrase);
      del.addEventListener('click', function () {
        if (del.dataset.confirm === '1') { T.remove(s.id); renderCustomList(); return; }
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
  // Crossfade + glide between the two views (~320ms). Instant when motion is reduced.
  var swapTimer = 0;
  function swapScreens(from, to) {
    clearTimeout(swapTimer);
    el.screenHome.classList.remove('is-leaving', 'is-entering');
    el.screenApp.classList.remove('is-leaving', 'is-entering');
    var finish = function () {
      from.hidden = true;
      from.classList.remove('is-leaving');
      to.classList.add('is-entering');
      to.hidden = false;
      window.scrollTo(0, 0);
      void to.offsetWidth; // commit the start state before transitioning
      to.classList.remove('is-entering');
    };
    if (reduceMotion || from.hidden) { finish(); return; }
    from.classList.add('is-leaving');
    swapTimer = setTimeout(finish, 160);
  }
  function showApp(push) {
    swapScreens(el.screenHome, el.screenApp);
    if (push && history.pushState) history.pushState({ screen: 'app' }, '', '#translate');
  }
  function showHome() {
    closeDrawer();
    stopAll(true); // leaving the translator always switches every sensor off
    swapScreens(el.screenApp, el.screenHome);
  }
  function launchTranslator() {
    primeSpeech();
    showApp(true);
    startCamera(); // one tap: open the translator and the camera together
  }
  el.btnStart.addEventListener('click', launchTranslator);
  document.querySelectorAll('.js-launch').forEach(function (b) {
    b.addEventListener('click', function () {
      launchTranslator();
      var tool = b.getAttribute('data-tool');
      if (tool !== null) setTimeout(function () { openDrawer(parseInt(tool, 10)); }, 360);
    });
  });
  el.btnHome.addEventListener('click', function () {
    if (history.state && history.state.screen === 'app') history.back();
    else showHome();
  });
  window.addEventListener('popstate', function () {
    if (!el.screenApp.hidden) showHome();
  });
  el.btnCameraInline.addEventListener('click', function () { startCamera(); });

  // =====================================================================
  // WIRING
  // =====================================================================
  // Two-word hints for the home Sign Guide.
  var SIGN_HINTS = {
    open_palm: 'Open palm', thumbs_up: 'Thumb up', thumbs_down: 'Thumb down', peace: 'Two fingers',
    index_up: 'Index raised', fist: 'Closed fist', ok: 'Pinched circle', call_me: 'Thumb & pinky',
    ily: 'ILY handshape', both_open: 'Both palms', namaste: 'Palms together', l_shape: 'L shape',
    three: 'Three fingers', pinky_up: 'Little finger', both_fists: 'Two fists'
  };
  var SIGN_CATS = {
    open_palm: 'greet', namaste: 'greet', ily: 'greet', l_shape: 'greet',
    thumbs_up: 'answer', thumbs_down: 'answer', ok: 'answer', index_up: 'answer', both_open: 'answer',
    peace: 'need', fist: 'need', call_me: 'need', three: 'need', pinky_up: 'need', both_fists: 'need'
  };
  var NEW_SIGNS = { namaste: 1, l_shape: 1, three: 1, pinky_up: 1, both_fists: 1 };

  // ---------- Thin-line hand illustrations (generated, 64x64, 1.5 stroke) ----------
  // Finger order: index, middle, ring, pinky. 'e' = extended, 'c' = curled.
  var HAND_POSES = {
    open_palm:   { f: 'eeee', thumb: 'out', spread: true },
    thumbs_up:   { f: 'cccc', thumb: 'up' },
    thumbs_down: { f: 'cccc', thumb: 'up', flip: true },
    peace:       { f: 'eecc', thumb: 'tuck', spread: true },
    index_up:    { f: 'eccc', thumb: 'tuck' },
    fist:        { f: 'cccc', thumb: 'tuck' },
    ok:          { f: 'peee', thumb: 'pinch', spread: true },
    call_me:     { f: 'ccce', thumb: 'out', spread: true },
    ily:         { f: 'ecce', thumb: 'out', spread: true },
    both_open:   { two: true },
    namaste:     { namaste: true },
    l_shape:     { f: 'eccc', thumb: 'out' },
    three:       { f: 'eeec', thumb: 'tuck', spread: true },
    pinky_up:    { f: 'ccce', thumb: 'tuck' },
    both_fists:  { twoFists: true }
  };
  function handShape(pose) {
    var xs = [23.2, 29.4, 35.6, 41.4], lens = [19, 22, 20, 15.5], spread = [-10, -3, 4, 12], w = 5.8, out = '';
    var folds = '';
    for (var i = 0; i < 4; i++) {
      var st = pose.f.charAt(i);
      if (st === 'p') continue;
      if (st === 'e') {
        var L = lens[i], a = pose.spread ? spread[i] : 0;
        out += '<rect class="f" x="' + (xs[i] - w / 2) + '" y="' + (31 - L) + '" width="' + w + '" height="' + (L + 8) + '" rx="' + (w / 2) +
          '" transform="rotate(' + a + ' ' + xs[i] + ' 34)"/>';
      } else {
        // curled: a rounded knuckle above the palm, fingertip fold inside it
        out += '<rect class="f" x="' + (xs[i] - w / 2) + '" y="25.5" width="' + w + '" height="12" rx="' + (w / 2) + '"/>';
        folds += '<path d="M' + (xs[i] - 2.1) + ' 36.5h4.2"/>';
      }
    }
    if (pose.thumb === 'out') out += '<rect class="f" x="15.4" y="30" width="6.6" height="18" rx="3.3" transform="rotate(-50 18.7 47)"/>';
    if (pose.thumb === 'up') out += '<rect class="f" x="15.6" y="11" width="6.6" height="27" rx="3.3" transform="rotate(-12 18.9 37)"/>';
    // palm, open at the top so finger bases read as knuckles; wrist lines below
    out += '<path class="f" d="M20 31v15c0 6.2 4.3 10 10 10h3.5c6.3 0 10.5-3.8 10.5-10.2V31"/><path d="M24.5 55.2V62M39.5 53.8V62"/>';
    out += folds;
    if (pose.thumb === 'tuck') out += '<rect class="f" x="18.8" y="38.5" width="17.5" height="6.4" rx="3.2"/>';
    if (pose.thumb === 'pinch') out += '<circle class="f" cx="20.5" cy="26.5" r="6.2"/><path d="M20 32.7c-2.2 3.4-2.6 7.2-1.6 11"/>';
    return out;
  }
  function handSVG(id) {
    var pose = HAND_POSES[id] || HAND_POSES.open_palm, body;
    if (pose.two || pose.twoFists) {
      var one = handShape(pose.two ? HAND_POSES.open_palm : HAND_POSES.fist);
      body = '<g transform="translate(-3 14) scale(.6)">' + one + '</g>' +
        '<g transform="translate(67 14) scale(-.6 .6)">' + one + '</g>';
    } else if (pose.namaste) {
      var flat = handShape({ f: 'eeee', thumb: 'none' });
      body = '<g transform="translate(76 2) scale(-1 1) rotate(13 32 60)">' + flat + '</g>' +
        '<g transform="translate(-12 2) rotate(13 32 60)">' + flat + '</g>';
    } else {
      body = handShape(pose);
      if (pose.flip) body = '<g transform="rotate(180 32 35.5)">' + body + '</g>';
    }
    return '<svg class="hand-ill" viewBox="6 6 52 58" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  function renderBuiltins() {
    el.builtinList.innerHTML = '';
    if (el.homeGuide) el.homeGuide.innerHTML = '';
    G.BUILTIN.forEach(function (s, i) {
      // Translator guide: illustration + phrase + full description.
      var li = document.createElement('li');
      li.innerHTML = handSVG(s.id); // static markup generated above, no user data
      var body = document.createElement('div');
      var word = document.createElement('span');
      word.className = 'sign-word';
      word.textContent = s.text;
      var how = document.createElement('span');
      how.className = 'sign-how';
      how.textContent = s.how;
      body.appendChild(word);
      body.appendChild(how);
      li.appendChild(body);
      el.builtinList.appendChild(li);

      // Home guide card: tap to hear it.
      if (!el.homeGuide) return;
      var card = document.createElement('li');
      card.className = 'sign-card';
      card.setAttribute('data-cat', SIGN_CATS[s.id] || 'need');
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--d', ((i % 5) * 0.05) + 's');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sign-btn';
      btn.title = s.how;
      btn.setAttribute('aria-label', 'Hear "' + s.text + '". Sign: ' + s.how);
      btn.innerHTML = handSVG(s.id) + '<span class="sign-play" aria-hidden="true"><svg class="ico"><use href="#i-speaker"/></svg></span>' +
        (NEW_SIGNS[s.id] ? '<span class="sign-new" aria-hidden="true">New</span>' : '');
      var phrase = document.createElement('span');
      phrase.className = 'sign-phrase';
      phrase.textContent = s.text;
      var hint = document.createElement('span');
      hint.className = 'sign-hint';
      hint.textContent = SIGN_HINTS[s.id] || s.name;
      btn.appendChild(phrase);
      btn.appendChild(hint);
      btn.addEventListener('click', function () { previewSign(btn, s.text); });
      card.appendChild(btn);
      el.homeGuide.appendChild(card);
    });
  }

  var playingCard = null;
  function previewSign(btn, text) {
    primeSpeech();
    if (playingCard) playingCard.classList.remove('playing');
    playingCard = btn;
    btn.classList.add('playing');
    var clear = function () { btn.classList.remove('playing'); if (playingCard === btn) playingCard = null; };
    var guard = setTimeout(clear, 6000);
    speak(text, { end: function () { clearTimeout(guard); clear(); } });
  }

  function initFilters() {
    var buttons = document.querySelectorAll('.filter');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        el.homeGuide.querySelectorAll('.sign-card').forEach(function (c) {
          var show = f === 'all' || c.getAttribute('data-cat') === f;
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

  el.btnCamera.addEventListener('click', function () { if (state.camOn) stopCamera(); else startCamera(); });
  el.btnFlip.addEventListener('click', flipCamera);
  el.btnMic.addEventListener('click', function () { if (state.micOn) stopMic(); else startMic(); });
  el.btnLocation.addEventListener('click', function () { if (state.locOn || state.locBusy) stopLocation(); else startLocation(); });
  el.btnStopAll.addEventListener('click', function () { closeDrawer(); stopAll(false); });

  el.video.addEventListener('loadedmetadata', updateStageSize);
  el.video.addEventListener('resize', updateStageSize);

  el.btnSpeakAll.addEventListener('click', function () {
    primeSpeech();
    if (!state.sentence.length) { notice('Nothing here yet. Sign something first.', false, 3000); return; }
    speak(state.sentence.map(outText).join('. '));
  });
  el.btnRepeat.addEventListener('click', function () {
    primeSpeech();
    if (state.lastSpoken) speak(state.lastSpoken);
    else notice('Nothing has been spoken yet.', false, 3000);
  });
  el.btnClear.addEventListener('click', function () { state.sentence = []; renderSentence(); });
  el.modeAuto.addEventListener('click', function () { setMode(true); });
  el.modeSentence.addEventListener('click', function () { setMode(false); });

  el.voiceSelect.addEventListener('change', function () { state.userPickedVoice = true; saveSettings(); });
  el.outLangSelect.addEventListener('change', function () {
    state.outLang = OUT_LANGS.indexOf(el.outLangSelect.value) >= 0 ? el.outLangSelect.value : 'en';
    state.userPickedVoice = false; // follow the new language with its best voice
    pickVoiceForLang(state.outLang !== 'en' ? state.outLang : (el.langSelect.value || 'en-IN'));
    saveSettings();
    if (state.lastSpoken) setText(el.spokenText, outText(state.lastSpoken), false);
    primeSpeech();
    speak(state.outLang === 'en' ? 'Hello' : 'Namaste');
  });
  var btnPreviewVoice = $('btnPreviewVoice');
  if (btnPreviewVoice) btnPreviewVoice.addEventListener('click', function () {
    primeSpeech();
    var v = selectedVoice();
    var lang = ((v && v.lang) || el.langSelect.value || 'en').toLowerCase();
    var SAMPLE = { hi: 'नमस्ते, मैं आपकी आवाज़ हूँ।', kn: 'ನಮಸ್ಕಾರ, ನಾನು ನಿಮ್ಮ ಧ್ವನಿ.', ta: 'வணக்கம், நான் உங்கள் குரல்.', te: 'నమస్కారం, నేను మీ స్వరం.',
      mr: 'नमस्कार, मी तुमचा आवाज आहे.', bn: 'নমস্কার, আমি আপনার কণ্ঠ।', es: 'Hola, esta es tu voz.', fr: 'Bonjour, voici votre voix.', de: 'Hallo, das ist deine Stimme.' };
    speak(SAMPLE[lang.split('-')[0]] || 'Hello. This is how your signs will sound.');
  });
  el.rateRange.addEventListener('input', function () {
    el.rateValue.textContent = parseFloat(el.rateRange.value).toFixed(2) + 'x';
  });
  el.rateRange.addEventListener('change', saveSettings);
  el.langSelect.addEventListener('change', function () {
    if (!state.userPickedVoice) pickVoiceForLang(el.langSelect.value);
    saveSettings();
    restartMicIfOn();
  });

  el.btnCapture.addEventListener('click', captureSign);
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

  // ---------- Init ----------
  (function init() {
    var s = loadSettings();
    if (typeof s.rate === 'number' && s.rate >= 0.7 && s.rate <= 1.4) el.rateRange.value = String(s.rate);
    el.rateValue.textContent = parseFloat(el.rateRange.value).toFixed(2) + 'x';
    if (s.lang) { ensureLangOption(s.lang); el.langSelect.value = s.lang; }
    else {
      var nav = (navigator.language || '').replace('_', '-');
      var match = Array.prototype.filter.call(el.langSelect.options, function (o) { return o.value.toLowerCase() === nav.toLowerCase(); })[0];
      if (match) el.langSelect.value = match.value;
    }
    if (OUT_LANGS.indexOf(s.outLang) >= 0) state.outLang = s.outLang;
    el.outLangSelect.value = state.outLang;
    setMode(s.autoSpeak !== false);
    renderSentence();
    renderBuiltins();
    initHome();
    renderCustomList();
    setSOSArmed(false);
    if (!SR) {
      el.micNotice.textContent = 'Live captions don\'t work in this browser. Try Chrome, Edge or Safari.';
      el.micNotice.hidden = false;
    }
    if (hasTTS) {
      populateVoices();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', populateVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = populateVoices;
      }
      setTimeout(function () {
        if (!state.voices.length) el.voiceSelect.options[0].textContent = 'Device default voice';
      }, 2500);
    } else {
      populateVoices();
    }
    if (!window.isSecureContext) {
      notice('Open this page with https:// so the camera and mic can work.', true, 12000);
    }
  })();
})();
