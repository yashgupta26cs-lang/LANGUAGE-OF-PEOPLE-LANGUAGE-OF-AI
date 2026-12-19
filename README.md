# ALL-LANGUAGE-AI

**LANGUAGE OF PEOPLE = LANGUAGE OF AI**

A real-time **sign language to speech** and **two-way accessibility bridge** that runs entirely in the browser on smartphones and laptops. No install, no login, no backend, no build step.

**Live app:** https://all-language-ai.onrender.com/

Open it on your phone, tap **CAMERA**, and sign.

**Deploy your own copy on Render (free static site):**

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/yashgupta26cs-lang/LANGUAGE-OF-PEOPLE-LANGUAGE-OF-AI)

The included `render.yaml` publishes the repo root as a static site with no build step.

## What it does

| Direction | How |
|---|---|
| Signer → hearing person | The camera tracks both hands (MediaPipe Hand Landmarker), recognises a sign, and speaks it aloud with your device's text-to-speech voice. |
| Hearing / blind person → signer | **MIC** turns their spoken reply into large live captions under **THEIR REPLY**. |
| Non-signer who cannot speak | **QUICK SPEAK** board of big tap-to-speak phrases, plus a red **SOS SPEAK LOCATION** button. |

## How it works

The app has three screens: **Home**, **Live Translator** and the **Sign Book**.

### Live Translator

Turn on the camera and sign. Two modes:

- **Conversation**: 30 signs, including moving signs (wave, circle, push, tap, side-to-side). Signs in a quick row are joined into one natural sentence, for example *help* + *doctor* becomes "Excuse me, I need a doctor. Could you please help me?"
- **Fingerspelling A–Z & 0–9**: spell words letter by letter (J and Z are drawn in the air). An open hand adds a space, a thumb-down deletes, a wave speaks the word. On-screen Space, Backspace, Clear and Speak buttons do the same.

When the other person talks, **Mic** shows their words as large captions and offers 3–4 one-tap replies ("Yes, please", "No, thank you", "Just a moment, please"), each with the matching sign. Everything said appears in a **Conversation** log with times and replay.

**Phrasing**: *Natural polite phrasing* (default) turns a sign like WATER into "Excuse me, could I please have some water?"; *Exact word readout* says just the word.

The **Tools** drawer has Quick Speak + SOS, Teach Any Sign (custom KNN signs, checked before the built-in ones, with export/import) and Voice Settings.

### Sign Book

136 signs in 8 chapters: ASL alphabet (26), ISL two-hand alphabet (26), numbers (14), greetings (14), daily needs (16), health & safety (14), people & places (12), feelings & questions (14).

- Smart search: "how to say doctor", "ISL letter K", "emergency", "water in Hindi".
- Chapter tabs and filters (Live detectable, ASL, ISL, Motion, Practised).
- Each sign has a line drawing, the handshape, 2–3 steps, a tip, and a **Listen** button in English, Hindi, Kannada, Tamil, Telugu and Spanish.
- **Practise live with camera**: the camera checks your sign, says "Great! Sign recognized!" and marks it practised (progress is saved in this browser).
- **Train this sign into my AI**: captures 10 frames of your own version, so the translator recognises it the way you sign it.

### Voice

Three levels, chosen under Voice Settings:

1. **Natural (instant, default)**: ranks the voices on your device and picks the most human one for the language (Edge Natural / Neural voices, Google, Apple Siri / Premium). Robotic voices are skipped.
2. **Studio Human HD**: Kokoro-82M runs on your device in a Web Worker (about 90 MB, downloaded once and cached). Four voices: Warm & Gentle, Calm Conversational, Calm & Clear, Soft Studio. English only; other languages use level 1. If it cannot load, the app quietly uses level 1.
3. **My API key (optional)**: OpenAI or ElevenLabs. The key is kept only in this browser's localStorage and is sent only to that provider.

Tone presets (Warm & Calm, Clear & Slow, Everyday) set a calm rate, pitch and volume. Text is never sent in capitals, so the voice never sounds like shouting, and phrases are queued so they never overlap.

### Built-in conversation signs

| Sign | Speaks |
|---|---|
| Open palm | Hello |
| Thumbs up / down | Yes / No |
| Peace / V | I need water |
| Index finger up | Please wait |
| Closed fist | Please help me |
| OK sign | I am okay |
| Call-me | Please call someone |
| I-love-you | I love you |
| Both hands open | Stop, please listen |
| Namaste | Namaste |
| L shape | Excuse me |
| Three fingers | I am hungry |
| Little finger up | I need the washroom |
| Both fists | I am not feeling well |
| Flat O (fingertips to thumb) | I would like some food |
| C shape | Please listen to me |
| Flat hand, palm out | Please stop |
| Two index fingers pointing together | I am in pain |
| Thumbs-up fist on open palm | Please help me |
| Wave | Hello, nice to meet you |
| Flat hand forward from chin | Thank you very much |
| Open hand circling on chest | Please |
| Fist circling on chest | I am sorry |
| Flat-O fingertips tapping | More, please |
| Both hands sweeping apart | All done, thank you |
| Index finger side to side | No, thank you |
| Bent fingers beckoning | Please come here |
| Shaking fist | This is an emergency |
| Nodding fist | Yes |

Note: I-love-you now says "I love you"; "Thank you" is the forward-from-chin movement, as in ASL.

**Speak in your language:** pick English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi, Bengali or Spanish from the globe menu. If the device has no voice for that language (for example Kannada in Chrome on Windows), an online voice is used for it.

A still sign must be held for 850 ms; a moving sign is spoken when the movement ends. The same sign waits 2 s before repeating. The only sound the app makes is the spoken voice.

## Privacy

Everything runs on your device. Video, audio, custom signs and practice progress never leave it. Network calls: the hand model (jsDelivr / Google Storage); the optional studio voice model (jsDelivr / Hugging Face, once); an online voice only for languages your device cannot speak; your own TTS provider only if you add a key; and OpenStreetMap Nominatim only when Location is on.

## Files

| File | Purpose |
|---|---|
| `index.html` | Home, Live Translator, Sign Book and tools panel |
| `styles.css` | Indigo, sindoor and marigold design system, light/dark, responsive layout |
| `home.js` | Home page motion, light/dark switch |
| `app.js` | Screens, camera/mic/location, MediaPipe runner, conversation and fingerspelling modes, practice mode, transcript, smart replies, voice settings, SOS |
| `gestures.js` | Landmark math (joint-angle finger curl, palm orientation), 20 still signs, A–Z / 0–9 classifier, vote smoothing, hold-to-confirm |
| `motion-engine.js` | 25-frame motion buffer: wave, circle, push, tap, sweep apart, side-to-side, shake, nod, J and Z |
| `trainer.js` | Custom KNN signs (checked first), linked to Sign Book entries, import/export |
| `voice-engine.js` | Voice ranking, tone presets, speech queue, Kokoro and API-key voices, online fallback |
| `tts-worker.js` | Web Worker that runs Kokoro-82M |
| `assistant.js` | Natural sentence smoother, translations, reply suggestions, Sign Book search |
| `sign-book-data.js` | The 136 Sign Book entries |
| `sign-book.js` | Sign Book screen: chapters, search, cards, detail panel |
| `hand-svg.js` | Line drawings of hand shapes and movements |
| `i18n.js` | Translations of built-in phrases |
| `assets/` | Editorial photography (Unsplash License) |

## Run locally

Camera and mic need HTTPS or `localhost`:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Browser support

- **Camera + sign recognition**: current Chrome, Edge, Safari (iOS 15+) and Firefox.
- **Spoken output**: all modern browsers; available voices depend on the device. Install extra language voices in your phone's text-to-speech settings.
- **Live captions (MIC)**: Chrome / Edge on Android and desktop, Safari 14.1+. Other browsers show a notice and the rest of the app keeps working.
