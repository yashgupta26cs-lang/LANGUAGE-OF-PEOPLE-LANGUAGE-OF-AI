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

1. **Home**: a short explanation, an animated 3D hand that acts out signs, and one button: **Let's Start**. The sign guide opens from the top-right button.
2. **Live translator**: one tap opens the camera. Show a sign, hold it still for a moment (a soft progress bar fills), and it is spoken aloud. Their spoken reply appears as large live text.

Everything else sits in a quiet **Tools** drawer (a bottom sheet on phones, a side panel on desktop):

- **Quick speak**: big tap-to-speak phrases, plus **SOS · Speak my location**.
- **Teach a sign**: type a phrase in any language or script (English, हिन्दी, ಕನ್ನಡ, தமிழ், Español…), tap **Capture sign**, and hold any 1-hand or 2-hand sign (ISL, ASL, regional or home signs). Saved on the device, with Export / Import to share sign packs.
- **Sign guide**: the 10 built-in signs.
- **Voice**: voice and speed, caption language, "speak right away" or "build a sentence".

The top bar has **Home**, one-tap **Camera** (with a flip button on phones), **Mic** and **Location** toggles, and a red **Stop** that turns everything off.

### Built-in signs

| Sign | Speaks |
|---|---|
| Open palm | Hello |
| Thumbs up | Yes |
| Thumbs down | No |
| Peace / V | I need water |
| Index finger up | Please wait |
| Closed fist | Please help me |
| OK sign | I am okay |
| Call-me | Please call someone |
| I-love-you | Thank you |
| Both hands open | Stop, please listen |
| Namaste (palms pressed together) | Namaste |
| L shape (thumb out, index up) | Excuse me |
| Three fingers up | I am hungry |
| Little finger up | I need the washroom |
| Both fists | I am not feeling well |

**Speak in your language:** pick English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi or Bengali from the globe menu on the Spoken Output panel. Built-in signs, Quick Speak and SOS are then spoken in that language with a matching voice (translations live in `i18n.js`; native-speaker corrections welcome). Custom signs are spoken exactly as you typed them. If the device has no voice for that language (for example Kannada in Chrome on Windows), the app uses an online voice for it, so that phrase is sent over the internet to be spoken. With an installed voice, everything stays on the device.

**Voice:** the app ranks the voices installed on your device and picks the most natural one for your language (Edge "Natural" voices, Google voices, Apple Premium/Enhanced/Siri voices). On Windows, Microsoft Edge has the best natural voices, including Indian English and Hindi. You can change the voice and hear a preview under **Voice Settings**.

A sign must be held for 850 ms before it is spoken, with a 2 s pause before the same sign repeats. Custom signs are checked before the built-in ones. The only sound the app makes is the spoken voice.

## Privacy

Everything runs on your device. Video, audio and custom signs never leave it. The only network calls are loading the hand model from jsDelivr / Google Storage, and (only when LOCATION is ON) an optional OpenStreetMap Nominatim address lookup.

## Files

| File | Purpose |
|---|---|
| `index.html` | Home page, live translator screen and tools panel |
| `home.js` | Home page motion: hand demo that follows the cursor, scroll story, rotating headline, counters, light/dark switch, magnetic buttons |
| `i18n.js` | Indian-language translations of built-in phrases |
| `styles.css` | Forest night and cream design system, motion, responsive layout |
| `assets/` | Editorial photography (Unsplash License) |
| `app.js` | Screens, drawer, camera/mic/location, MediaPipe runner, speech in and out, sentence builder, SOS |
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
