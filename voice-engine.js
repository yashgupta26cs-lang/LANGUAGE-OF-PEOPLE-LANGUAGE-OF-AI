/*
 * ALL-LANGUAGE-AI — voice-engine.js
 * Human-grade, calm speech output with a 3-tier architecture:
 *   Tier 1  Studio Human Voice: Kokoro-82M neural TTS in a Web Worker (opt-in, English).
 *   Tier 2  Smart natural browser voice (instant default): a weighted voice
 *           quality scorer over speechSynthesis voices, regional auto-match,
 *           metallic legacy voices pushed to the bottom.
 *   Tier 3  Optional studio API voice with your own key (ElevenLabs or OpenAI).
 * Plus: anti-shouting prosody (no ALL-CAPS ever reaches a voice), calm tone
 * presets, a single speech queue (two utterances never overlap), sentence
 * micro-pauses, and a gentle Web Audio warmth filter for generated audio.
 * Every failure falls back silently to the next tier.
 * Classic script: exposes window.ALAVoice.
 */
(function (global) {
  'use strict';

  var VOICE_KEY = 'ala_voice_v1';
  var BYOK_KEY = 'ala_byok_v1';
  var hasTTS = 'speechSynthesis' in global && typeof global.SpeechSynthesisUtterance === 'function';

  var PRESETS = {
    warm: { id: 'warm', label: 'Warm & Calm', rate: 0.92, pitch: 0.97, volume: 0.84 },
    clear: { id: 'clear', label: 'Clear & Slow', rate: 0.80, pitch: 0.98, volume: 0.90 },
    natural: { id: 'natural', label: 'Natural Everyday', rate: 0.98, pitch: 1.00, volume: 0.86 }
  };

  var PERSONAS = [
    { id: 'af_heart', label: 'Warm & Gentle (Female)' },
    { id: 'af_bella', label: 'Calm Conversational (Female)' },
    { id: 'am_michael', label: 'Calm & Clear (Male)' },
    { id: 'bf_emma', label: 'Soft Studio (British Female)' }
  ];

  // ---------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------
  function read(key) { try { return JSON.parse(global.localStorage.getItem(key)) || {}; } catch (e) { return {}; } }
  function write(key, v) { try { global.localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  var saved = read(VOICE_KEY);
  var cfg = {
    preset: PRESETS[saved.preset] ? saved.preset : 'warm',
    rate: typeof saved.rate === 'number' && saved.rate >= 0.6 && saved.rate <= 1.4 ? saved.rate : null,
    tier: saved.tier === 'neural' || saved.tier === 'api' ? saved.tier : 'device',
    persona: PERSONAS.some(function (p) { return p.id === saved.persona; }) ? saved.persona : 'af_heart'
  };
  var byok = read(BYOK_KEY);
  function persist() { write(VOICE_KEY, cfg); }

  var listeners = [];
  function emit(what) { listeners.forEach(function (fn) { try { fn(what); } catch (e) { /* listener error */ } }); }
  function notice(msg) { emit({ type: 'notice', message: msg }); }

  // ---------------------------------------------------------------------
  // Anti-shouting prosody: turn sign glosses and ALL-CAPS into calm prose.
  // ---------------------------------------------------------------------
  var KEEP_CAPS = { SOS: 1, ASL: 1, ISL: 1, BSL: 1, ATM: 1, ID: 1, OTP: 1, PIN: 1, UPI: 1, AI: 1, TV: 1, USB: 1 };
  function sentenceCase(s) {
    return s.toLowerCase().replace(/(^\s*|[.!?।]\s+)(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/\bi\b/g, 'I').replace(/\bi'm\b/gi, "I'm");
  }
  function shape(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    t = t.replace(/\s*[·•|]\s*/g, ', ').replace(/_/g, ' ').replace(/\bOK\b/g, 'okay');
    var letters = t.replace(/[^\p{L}]/gu, '');
    var caseless = letters && letters.toLowerCase() === letters.toUpperCase(); // scripts without case (Devanagari, Tamil…)
    if (!caseless && letters.length > 1 && letters === letters.toUpperCase()) {
      t = sentenceCase(t);
    } else if (!caseless) {
      // Shouted words inside normal text ("please HELP me") -> lower case, keeping real acronyms.
      t = t.replace(/\b(\p{Lu}{3,})\b/gu, function (w) { return KEEP_CAPS[w] ? w : w.toLowerCase(); });
      t = t.charAt(0).toUpperCase() + t.slice(1);
    }
    t = t.replace(/!+/g, '.').replace(/\?{2,}/g, '?').replace(/\.{2,}/g, '.');
    if (!caseless && !/[.!?।…,:]$/.test(t)) t += '.';
    return t;
  }

  /** Sentence-sized chunks: short utterances sound calmer and never get cut off. */
  function chunks(text, max) {
    max = max || 180;
    var parts = text.match(/[^.!?।]+[.!?।]*\s*/g) || [text], out = [];
    parts.forEach(function (p) {
      p = p.trim();
      while (p.length > max) {
        var cut = p.lastIndexOf(', ', max);
        if (cut < 40) cut = p.lastIndexOf(' ', max);
        if (cut < 40) cut = max;
        out.push(p.slice(0, cut + 1).trim());
        p = p.slice(cut + 1).trim();
      }
      if (p) out.push(p);
    });
    return out.length ? out : [text];
  }

  // ---------------------------------------------------------------------
  // Tier 2: voice quality scorer
  // ---------------------------------------------------------------------
  var voices = [];
  var LEGACY = /\b(microsoft (david|zira|mark|hazel|george|susan|heera|ravi|kalpana|hemant)|espeak|festival|mbrola|pico)\b/i;
  var NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy)\b/i;

  function baseLang(tag) { return String(tag || '').toLowerCase().replace('_', '-').split('-')[0]; }
  function normTag(tag) { return String(tag || '').toLowerCase().replace('_', '-'); }

  /** Higher is more human. lang (optional) adds the regional match. */
  function scoreVoice(v, lang) {
    var n = (v.name || '').toLowerCase(), s = 0;
    if (/online \(natural\)|\bnatural\b|neural/.test(n)) s += 100;
    else if (/microsoft (aria|jenny|guy|neerja|prabhat|swara|madhur|sonia|ryan|libby|natasha|william|elvira|denise|henri)/.test(n)) s += 100;
    else if (/google/.test(n)) s += 75;
    else if (/\b(samantha|karen|daniel|rishi|moira|tessa|serena|veena|lekha|kanya|ava|allison|susan|tom|alex|nicky|evan|zoe)\b/.test(n)) s += 75;
    if (/enhanced|premium|siri/.test(n)) s += 75;
    if (LEGACY.test(n)) s -= 200;
    if (NOVELTY.test(n) && !/google|natural/.test(n)) s -= 150;
    if (/compact/.test(n)) s -= 40;
    if (!v.localService) s += 4;
    if (lang) {
      var tag = normTag(lang), vt = normTag(v.lang);
      if (vt === tag) s += 40;
      else if (baseLang(vt) === baseLang(tag)) s += 20;
      else s -= 500; // wrong language is never a good choice
    }
    if (v['default']) s += 1;
    return s;
  }
  function isNatural(v) { return scoreVoice(v) >= 75; }

  function refreshVoices() {
    if (!hasTTS) return;
    var list = global.speechSynthesis.getVoices() || [];
    if (!list.length) return;
    var changed = list.length !== voices.length;
    voices = list.slice();
    if (changed) emit({ type: 'voices' });
  }
  if (hasTTS) {
    refreshVoices();
    if (typeof global.speechSynthesis.addEventListener === 'function') global.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    else global.speechSynthesis.onvoiceschanged = refreshVoices;
    // Chrome loads voices late and Safari sometimes never fires voiceschanged: poll for a while.
    var polls = 0;
    var poll = setInterval(function () { refreshVoices(); if (++polls > 40 || voices.length > 1 && polls > 12) clearInterval(poll); }, 250);
  }

  function getVoices() {
    return voices.slice().sort(function (a, b) {
      return (a.lang || '').localeCompare(b.lang || '') || scoreVoice(b) - scoreVoice(a) || a.name.localeCompare(b.name);
    });
  }

  /** Best installed voice for a BCP-47 tag (exact region first), or null. */
  function bestVoiceFor(lang) {
    if (!voices.length || !lang) return null;
    var best = null, bestScore = -Infinity;
    voices.forEach(function (v) {
      var sc = scoreVoice(v, lang);
      if (sc > bestScore) { bestScore = sc; best = v; }
    });
    return bestScore > -300 ? best : null;
  }
  function voiceByURI(uri) {
    for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === uri) return voices[i];
    return null;
  }

  // ---------------------------------------------------------------------
  // Web Audio: gentle warmth filter + soft limiter for generated audio
  // ---------------------------------------------------------------------
  var actx = null, chainIn = null, outGain = null;
  function audioCtx() {
    if (actx) return actx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try {
      actx = new AC();
      var low = actx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 180; low.gain.value = 1.5;
      var mid = actx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 3200; mid.Q.value = 1; mid.gain.value = -2;
      var high = actx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 7500; high.gain.value = -3;
      var lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 12000;
      var comp = actx.createDynamicsCompressor();
      comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.005; comp.release.value = 0.2;
      outGain = actx.createGain();
      low.connect(mid); mid.connect(high); high.connect(lp); lp.connect(comp); comp.connect(outGain); outGain.connect(actx.destination);
      chainIn = low;
    } catch (e) { actx = null; }
    return actx;
  }

  // ---------------------------------------------------------------------
  // The speech queue: exactly one job speaks at a time.
  // ---------------------------------------------------------------------
  var queue = [];
  var active = null;   // { job, cancel() }
  var jobSeq = 0;

  function currentPreset() { return PRESETS[cfg.preset] || PRESETS.warm; }
  function currentRate() { return cfg.rate || currentPreset().rate; }

  /**
   * Speak text. opts: { lang, voiceURI, onstart, onend, queue (append instead of interrupt) }.
   * Returns the job id.
   */
  function speak(text, opts) {
    opts = opts || {};
    var said = shape(text);
    if (!said) { if (opts.onend) opts.onend(); return 0; }
    var job = { id: ++jobSeq, text: said, lang: opts.lang || 'en', voiceURI: opts.voiceURI || '', onstart: opts.onstart, onend: opts.onend, started: false };
    if (!opts.queue) stop();
    queue.push(job);
    pump();
    return job.id;
  }

  function stop() {
    var pending = queue.splice(0);
    pending.forEach(function (j) { if (j.onend) try { j.onend(); } catch (e) { /* ignore */ } });
    if (active) { var a = active; active = null; a.cancel(); }
    if (hasTTS) try { global.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  }

  function pump() {
    if (active || !queue.length) return;
    var job = queue.shift();
    var finished = false;
    var done = function () {
      if (finished) return;
      finished = true;
      if (active && active.job === job) active = null;
      if (job.onend) try { job.onend(); } catch (e) { /* ignore */ }
      emit({ type: 'speaking', speaking: false });
      setTimeout(pump, 0);
    };
    var started = function () {
      if (job.started) return;
      job.started = true;
      emit({ type: 'speaking', speaking: true });
      if (job.onstart) try { job.onstart(); } catch (e) { /* ignore */ }
    };
    active = { job: job, cancel: function () {
      if (finished) return;
      finished = true;
      if (this.stopRoute) this.stopRoute();
      if (job.onend) try { job.onend(); } catch (e) { /* ignore */ }
      emit({ type: 'speaking', speaking: false });
    } };
    route(job, started, done, active);
  }

  function route(job, started, done, handle) {
    var isEn = baseLang(job.lang) === 'en';
    if (cfg.tier === 'api' && byok.key && byok.provider) {
      return speakApi(job, started, done, handle, function () { speakDevice(job, started, done, handle); });
    }
    if (cfg.tier === 'neural' && isEn && neural.state === 'ready') {
      return speakNeural(job, started, done, handle, function () { speakDevice(job, started, done, handle); });
    }
    speakDevice(job, started, done, handle);
  }

  // ---------- Tier 2: device voice (or the online voice for missing languages) ----------
  function speakDevice(job, started, done, handle) {
    var lang = job.lang;
    var v = job.voiceURI ? voiceByURI(job.voiceURI) : null;
    if (v && baseLang(v.lang) !== baseLang(lang)) v = null;
    if (!v) v = bestVoiceFor(lang === 'en' ? (global.navigator && /^en/i.test(navigator.language) ? navigator.language : 'en-IN') : lang);
    if (!v && baseLang(lang) !== 'en') return speakOnline(job, started, done, handle);
    if (!hasTTS) { notice('This browser cannot speak aloud. The words are shown on screen.'); done(); return; }
    var synth = global.speechSynthesis;
    var p = currentPreset(), parts = chunks(job.text), i = 0, alive = true;
    handle.stopRoute = function () { alive = false; try { synth.cancel(); } catch (e) { /* ignore */ } };
    var next = function () {
      if (!alive) return;
      if (i >= parts.length) { done(); return; }
      var u = new SpeechSynthesisUtterance(parts[i++]);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === 'en' ? 'en-IN' : lang;
      u.rate = currentRate(); u.pitch = p.pitch; u.volume = p.volume;
      var ended = false;
      var end = function () {
        if (ended) return;
        ended = true;
        clearTimeout(guard);
        // Natural micro-pause between sentences.
        setTimeout(next, i < parts.length ? 140 : 0);
      };
      u.onstart = started;
      u.onend = end;
      u.onerror = end;
      // Safety net: some engines never fire events (no voices installed).
      var guard = setTimeout(function () { if (!synth.speaking) end(); }, 2500 + u.text.length * 110);
      synth.speak(u);
    };
    // Some engines drop an utterance queued in the same tick as cancel().
    setTimeout(next, 40);
  }

  // Online voice for languages the device has no voice for (for example Kannada in Chrome on Windows).
  var onlineTold = {};
  function speakOnline(job, started, done, handle) {
    var parts = [];
    chunks(job.text, 180).forEach(function (c) { parts.push(c); });
    var tl = baseLang(job.lang), i = 0, audio = new Audio();
    audio.preload = 'auto';
    audio.volume = currentPreset().volume;
    var alive = true;
    handle.stopRoute = function () { alive = false; audio.onended = audio.onerror = null; try { audio.pause(); } catch (e) { /* ignore */ } };
    var fail = function () {
      if (!alive) return;
      notice('Could not play this language aloud. Check your internet, or install the language voice in your device settings.');
      done();
    };
    var playNext = function () {
      if (!alive) return;
      if (i >= parts.length) { done(); return; }
      audio.src = 'https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=' + encodeURIComponent(tl) + '&q=' + encodeURIComponent(parts[i++]);
      audio.playbackRate = Math.max(0.7, Math.min(1.3, currentRate() / 0.95));
      var pr = audio.play();
      if (pr && pr.catch) pr.catch(function (err) { if (err && err.name !== 'AbortError') fail(); });
    };
    audio.onplaying = function () {
      started();
      if (!onlineTold[tl]) { onlineTold[tl] = true; emit({ type: 'online-voice', lang: job.lang }); }
    };
    audio.onended = function () { setTimeout(playNext, 120); };
    audio.onerror = fail;
    playNext();
  }

  // ---------- Generated audio playback (Tier 1 and Tier 3) ----------
  function playBuffer(buffer, handle, started) {
    return new Promise(function (resolve) {
      var ctx = audioCtx();
      if (!ctx) { resolve(false); return; }
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      outGain.gain.value = currentPreset().volume;
      src.connect(chainIn);
      src.onended = function () { resolve(true); };
      var prevStop = handle.stopRoute;
      handle.stopRoute = function () { try { src.onended = null; src.stop(); } catch (e) { /* ignore */ } if (prevStop) prevStop(); resolve(false); };
      if (ctx.state === 'suspended') ctx.resume();
      started();
      src.start();
    });
  }

  // ---------- Tier 1: Kokoro neural voice in a worker ----------
  var neural = { state: 'off', progress: 0, worker: null, files: {}, pending: {}, seq: 0 };

  function neuralSupported() {
    return typeof global.Worker === 'function' && typeof global.WebAssembly === 'object' && !!(global.AudioContext || global.webkitAudioContext);
  }

  function setNeuralState(s, extra) {
    neural.state = s;
    emit({ type: 'neural', state: s, progress: neural.progress, message: extra || '' });
  }

  /** Starts the one-time neural voice download (non-blocking). Safe to call repeatedly. */
  function enableNeural() {
    if (neural.state === 'ready' || neural.state === 'loading') return;
    if (!neuralSupported()) { setNeuralState('failed', 'This browser cannot run the studio voice. Using the natural device voice.'); return; }
    var mem = global.navigator && navigator.deviceMemory;
    if (mem && mem < 2) { setNeuralState('failed', 'This device has too little memory for the studio voice. Using the natural device voice.'); return; }
    try {
      neural.worker = new Worker('tts-worker.js', { type: 'module' });
    } catch (e) {
      setNeuralState('failed', 'The studio voice could not start here. Using the natural device voice.');
      return;
    }
    neural.files = {};
    neural.progress = 0;
    setNeuralState('loading');
    neural.worker.onmessage = function (e) {
      var m = e.data || {};
      if (m.type === 'progress') {
        if (m.file && m.total) neural.files[m.file] = { loaded: m.loaded, total: m.total };
        var L = 0, T = 0;
        Object.keys(neural.files).forEach(function (k) { L += neural.files[k].loaded; T += neural.files[k].total; });
        neural.progress = T ? Math.min(0.99, L / T) : 0;
        emit({ type: 'neural', state: 'loading', progress: neural.progress, loadedMB: L / 1048576, totalMB: T / 1048576 });
      } else if (m.type === 'ready') {
        neural.progress = 1;
        setNeuralState('ready');
      } else if (m.type === 'audio') {
        var cb = neural.pending[m.id];
        delete neural.pending[m.id];
        if (cb) cb(null, m.audio, m.rate);
      } else if (m.type === 'error') {
        if (m.id && neural.pending[m.id]) { var c2 = neural.pending[m.id]; delete neural.pending[m.id]; c2(new Error(m.message)); return; }
        failNeural();
      }
    };
    neural.worker.onerror = function () { failNeural(); };
    neural.worker.postMessage({ type: 'load' });
  }
  function failNeural() {
    if (neural.worker) try { neural.worker.terminate(); } catch (e) { /* ignore */ }
    neural.worker = null;
    Object.keys(neural.pending).forEach(function (k) { neural.pending[k](new Error('stopped')); });
    neural.pending = {};
    setNeuralState('failed', 'The studio voice could not load (offline or not supported). Using the natural device voice.');
  }

  function generateNeural(text) {
    return new Promise(function (resolve, reject) {
      if (!neural.worker) { reject(new Error('no worker')); return; }
      var id = ++neural.seq;
      neural.pending[id] = function (err, audio, rate) { if (err) reject(err); else resolve({ audio: audio, rate: rate }); };
      var speed = Math.max(0.8, Math.min(1.1, currentRate() / 0.95));
      neural.worker.postMessage({ type: 'generate', id: id, text: text, voice: cfg.persona, speed: speed });
    });
  }

  function speakNeural(job, started, done, handle, fallback) {
    var ctx = audioCtx();
    if (!ctx) { fallback(); return; }
    var parts = chunks(job.text, 220), alive = true, first = true;
    handle.stopRoute = function () { alive = false; };
    // Generate the next sentence while the current one plays.
    var gen = parts.map(function () { return null; });
    var ensure = function (k) { if (k < parts.length && !gen[k]) gen[k] = generateNeural(parts[k]); return gen[k]; };
    var step = function (k) {
      if (!alive) return;
      if (k >= parts.length) { done(); return; }
      var waited = false;
      var timer = first ? setTimeout(function () { waited = true; if (alive) { alive = false; fallback(); } }, 6000) : 0;
      ensure(k).then(function (r) {
        clearTimeout(timer);
        if (!alive || waited) return;
        first = false;
        ensure(k + 1);
        var buf = ctx.createBuffer(1, r.audio.length, r.rate);
        buf.getChannelData(0).set(r.audio);
        playBuffer(buf, handle, started).then(function (ok) {
          if (!alive) return;
          if (!ok && !job.started) { fallback(); return; }
          setTimeout(function () { step(k + 1); }, 160);
        });
      }).catch(function () {
        clearTimeout(timer);
        if (!alive || waited) return;
        alive = false;
        fallback();
      });
    };
    step(0);
  }

  // ---------- Tier 3: your own API key (ElevenLabs or OpenAI) ----------
  var apiTold = false;
  function speakApi(job, started, done, handle, fallback) {
    var ctx = audioCtx();
    if (!ctx || !global.fetch) { fallback(); return; }
    var alive = true;
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    handle.stopRoute = function () { alive = false; if (ctrl) ctrl.abort(); };
    var req;
    if (byok.provider === 'elevenlabs') {
      var vid = byok.voice || '21m00Tcm4TlvDq8ikWAM';
      req = fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(vid) + '?output_format=mp3_44100_128', {
        method: 'POST',
        signal: ctrl ? ctrl.signal : undefined,
        headers: { 'xi-api-key': byok.key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
        body: JSON.stringify({ text: job.text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.15 } })
      });
    } else {
      req = fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        signal: ctrl ? ctrl.signal : undefined,
        headers: { 'Authorization': 'Bearer ' + byok.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: byok.voice || 'coral', input: job.text, response_format: 'mp3',
          instructions: 'Speak warmly, calmly and gently, at a relaxed conversational pace, like a kind friend. Never shout.' })
      });
    }
    req.then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(function (ab) {
      if (!alive) return null;
      return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); });
    }).then(function (buf) {
      if (!alive || !buf) return;
      playBuffer(buf, handle, started).then(function () { if (alive) done(); });
    }).catch(function (err) {
      if (!alive) return;
      if (!apiTold) { apiTold = true; notice('Your studio voice key did not work (' + (err && err.message || 'error') + '). Using the natural device voice.'); }
      fallback();
    });
  }

  // ---------------------------------------------------------------------
  // Mobile unlock: call on the first tap so later automatic speech is allowed.
  // ---------------------------------------------------------------------
  var primed = false;
  function prime() {
    if (hasTTS && !primed) {
      try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; global.speechSynthesis.speak(u); primed = true; } catch (e) { /* ignore */ }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    if ((cfg.tier !== 'device') && !actx) audioCtx();
  }

  function isSpeaking() { return !!active || (hasTTS && global.speechSynthesis.speaking); }

  // ---------------------------------------------------------------------
  // Public settings API
  // ---------------------------------------------------------------------
  function setPreset(id) { if (PRESETS[id]) { cfg.preset = id; cfg.rate = null; persist(); emit({ type: 'settings' }); } }
  function setRate(r) { r = parseFloat(r); if (r >= 0.6 && r <= 1.4) { cfg.rate = r; persist(); } }
  function setTier(t) {
    cfg.tier = t === 'neural' || t === 'api' ? t : 'device';
    persist();
    if (cfg.tier === 'neural') enableNeural();
    emit({ type: 'settings' });
  }
  function setPersona(id) { if (PERSONAS.some(function (p) { return p.id === id; })) { cfg.persona = id; persist(); } }
  function setApi(o) {
    byok = { provider: o && o.provider === 'elevenlabs' ? 'elevenlabs' : 'openai', key: String(o && o.key || '').trim(), voice: String(o && o.voice || '').trim() };
    apiTold = false;
    if (byok.key) write(BYOK_KEY, byok); else try { global.localStorage.removeItem(BYOK_KEY); } catch (e) { /* ignore */ }
  }
  function clearApi() { byok = {}; try { global.localStorage.removeItem(BYOK_KEY); } catch (e) { /* ignore */ } if (cfg.tier === 'api') setTier('device'); }

  // If the studio voice was chosen on an earlier visit, warm it up from the cache once the page is idle.
  if (cfg.tier === 'neural') {
    var warm = function () { enableNeural(); };
    if (global.requestIdleCallback) global.requestIdleCallback(warm, { timeout: 4000 }); else setTimeout(warm, 2500);
  }

  global.ALAVoice = {
    PRESETS: PRESETS,
    PERSONAS: PERSONAS,
    hasTTS: hasTTS,
    shape: shape,
    chunks: chunks,
    scoreVoice: scoreVoice,
    isNatural: isNatural,
    getVoices: getVoices,
    bestVoiceFor: bestVoiceFor,
    voiceByURI: voiceByURI,
    refreshVoices: refreshVoices,
    speak: speak,
    stop: stop,
    prime: prime,
    isSpeaking: isSpeaking,
    on: function (fn) { listeners.push(fn); },
    settings: function () { return { preset: cfg.preset, rate: currentRate(), tier: cfg.tier, persona: cfg.persona, neural: neural.state, neuralProgress: neural.progress, api: { provider: byok.provider || 'openai', hasKey: !!byok.key, voice: byok.voice || '' } }; },
    setPreset: setPreset,
    setRate: setRate,
    setTier: setTier,
    setPersona: setPersona,
    setApi: setApi,
    clearApi: clearApi,
    enableNeural: enableNeural,
    neuralSupported: neuralSupported
  };
})(typeof window !== 'undefined' ? window : globalThis);
