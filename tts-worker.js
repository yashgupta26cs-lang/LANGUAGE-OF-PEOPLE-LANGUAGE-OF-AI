/*
 * ALL-LANGUAGE-AI — tts-worker.js (module Web Worker)
 * Tier 1 "Studio Human Voice": Kokoro-82M neural text-to-speech running fully
 * in the browser through kokoro-js (ONNX Runtime Web, WASM, 8-bit weights).
 * Runs off the main thread so the camera, hand tracking and UI never stutter.
 * Model files are cached by the browser (Cache Storage), so they download once.
 *
 * Messages in:  { type: 'load' } | { type: 'generate', id, text, voice, speed }
 * Messages out: { type: 'progress', file, loaded, total } | { type: 'ready' }
 *               { type: 'audio', id, audio: Float32Array, rate } | { type: 'error', id?, message }
 */
const KOKORO_URL = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let tts = null;
let loading = null;

async function load() {
  if (tts) return tts;
  if (loading) return loading;
  loading = (async () => {
    const { KokoroTTS } = await import(KOKORO_URL);
    tts = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (p) => {
        if (p && p.status === 'progress') {
          self.postMessage({ type: 'progress', file: p.file || '', loaded: p.loaded || 0, total: p.total || 0 });
        }
      }
    });
    return tts;
  })();
  try {
    return await loading;
  } catch (err) {
    loading = null;
    throw err;
  }
}

self.addEventListener('message', async (e) => {
  const m = e.data || {};
  if (m.type === 'load') {
    try {
      await load();
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'error', message: String((err && err.message) || err) });
    }
    return;
  }
  if (m.type === 'generate') {
    try {
      const model = await load();
      const out = await model.generate(String(m.text || ''), { voice: m.voice || 'af_heart', speed: m.speed || 1 });
      const audio = out.audio instanceof Float32Array ? out.audio : new Float32Array(out.audio);
      self.postMessage({ type: 'audio', id: m.id, audio, rate: out.sampling_rate || 24000 }, [audio.buffer]);
    } catch (err) {
      self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) });
    }
  }
});
