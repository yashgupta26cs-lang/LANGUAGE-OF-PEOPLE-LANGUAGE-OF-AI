# ALL-LANGUAGE-AI

**LANGUAGE OF PEOPLE = LANGUAGE OF AI**

A real-time **sign language to speech** and **two-way accessibility bridge** that runs entirely in the browser on smartphones and laptops. No install, no login, no backend, no build step.

**Live app:** https://yashgupta26cs-lang.github.io/LANGUAGE-OF-PEOPLE-LANGUAGE-OF-AI/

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

## Features

- **Top sensor bar** with live ON/OFF status for **CAMERA** (with **FLIP CAM** for front/rear), **MIC**, **LOCATION**, and a red **STOP ALL** kill switch that stops every camera track, speech recognition, speech output and location.
- **Hand tracking**: 21-point skeleton drawn over the video, mirrored for the front camera only, with `NO HAND DETECTED` / `HOLD STEADY` / `CONFIRMED` status.
- **Hold-to-confirm**: a sign must be held for 850 ms (yellow progress bar) before it is spoken, with a 2 s cooldown before the same sign can repeat.
- **10 built-in signs**

  | Sign | Speaks |
  |---|---|
  | Open palm | Hello |
  | Thumbs up | Yes |
  | Thumbs down | No |
  | Peace / V | I need water |
  | Index finger up | Please wait |
  | Closed fist | Please help me |
  | OK sign | I am okay |
  | Call-me (thumb + pinky) | Please call someone |
  | I-love-you (thumb + index + pinky) | Thank you |
  | Both hands open | Stop, please listen |

- **TEACH ANY SIGN**: type a phrase in any language or script (English, हिन्दी, ಕನ್ನಡ, தமிழ், Español…), press **CAPTURE SIGN (10 SAMPLES)**, and hold any 1-hand or 2-hand sign (ISL, ASL, regional or home signs). Custom signs are matched with a KNN classifier before the built-in ones, saved in `localStorage`, and can be shared with **EXPORT JSON** / **IMPORT JSON**.
- **Voice controls**: any installed voice, speech rate 0.7x–1.4x, **AUTO-SPEAK** or **SENTENCE MODE**, and a sentence builder with **SPEAK ALL**, **REPEAT LAST** and **CLEAR**.
- **LOCATION** (only when tapped) suggests a matching voice and caption language for your region (for example `kn-IN` in Karnataka, `hi-IN` in North India) and arms **SOS SPEAK LOCATION**, which speaks "Emergency, I need help" followed by your area and coordinates.
- **Accessible by design**: pure black / white high contrast, yellow for detection and focus, green for live sensors, red for STOP ALL and SOS, square corners everywhere, large tap targets, and no UI sound effects. The only audio is intentional speech.

## Privacy

Everything runs on your device. Video, audio and custom signs never leave it. The only network calls are loading the hand model from jsDelivr / Google Storage, and (only when LOCATION is ON) an optional OpenStreetMap Nominatim address lookup.

## Files

| File | Purpose |
|---|---|
| `index.html` | Semantic, accessible, mobile-first markup |
| `styles.css` | High-contrast industrial theme (`border-radius: 0` everywhere) |
| `app.js` | Sensor lifecycle, MediaPipe runner, TTS/STT, sentence builder, SOS, tabs |
| `gestures.js` | Wrist-relative normalized landmark math, 10-sign classifier, hold-to-confirm stabilizer |
| `trainer.js` | "Teach Any Sign" KNN trainer with localStorage and JSON import/export |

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
