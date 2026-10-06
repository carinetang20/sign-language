# 2Sign

2Sign is a communication tool for sign, text, translation, and speech. The website lives in `web/` and is served by `server.py`. An Android prototype is described later in this file.

## Description

2Sign helps a sign-language user and a hearing user share a conversation. A camera can track hands, a small on-device vocabulary can turn a steady hand shape into text, known words can be shown in another language, and the browser can speak that text. The reverse path lets a hearing person speak or type, then save that line in a conversation.

## Features

- Home, Translate, Conversation, Learn, Practice, Emergency, About, Settings, and Privacy
- Camera preview with start, stop, switch, and capture
- MediaPipe hand landmarks drawn on the preview
- Stability gate so a repeated pose is not added over and over (`CONFIDENCE_THRESHOLD`, `STABILITY_FRAMES`, `COOLDOWN_TIME` in `web/2sign.js`)
- Sentence chips with edit, undo, clear, and speech
- Local glossary for English, Bahasa Melayu, Chinese, and the other languages already in the app
- Browser text-to-speech, including pause, resume, and replay
- Browser speech-to-text where the browser supports it
- Conversations saved in `localStorage`, with rename, delete, and recent days
- A Learn page that marks missing sign media as placeholders
- Practice lesson that shows a match score from the hand tracker
- Emergency camera for an urgent signed message, spoken aloud. The app does not call emergency services
- Font size, contrast, reduced motion, dark mode, captions, and sound, stored in `localStorage`

## Supported Languages

The output list includes English, Bahasa Melayu, and Chinese, plus Tamil, Arabic, Spanish, French, Indonesian, Japanese, Korean, Hindi, Thai, German, Portuguese, and Vietnamese. Known signs use the glossary in `web/languages.js`. Sentences that are not in that glossary stay as written.

## Technologies

- Frontend: HTML, CSS, JavaScript
- Hands: MediaPipe Hands in the browser
- Optional sign-to-text: Roboflow through `server.py`, and Sign-Speak for live sentences
- Speech: Web Speech API
- Storage: `localStorage` for conversations and settings, SQLite through `server.py` for saved translation rows

## Installation

Python 3 is enough for the website. No Node.js install is required.

```bash
cp .env.example .env
python3 server.py
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080).

## Environment Variables

Copy `.env.example` to `.env`. `.env` is listed in `.gitignore`.

- `ROBOFLOW_API_KEY`, `ROBOFLOW_MODEL`, `ROBOFLOW_VERSION`, `ROBOFLOW_TASK` — optional BIM model. Leave the key empty and the page explains that the model is not configured.
- `CONFIDENCE_THRESHOLD` — server-side cutoff for a Roboflow result
- `DEMO_MODE` — labelled sample predictions. These are not model output.
- `SIGN_SPEAK_API_KEY` — optional live sentence transcription. The key stays in `.env`.

Do not put keys in HTML, CSS, or JavaScript.

## Running Locally

```bash
python3 server.py
```

Then open [http://127.0.0.1:8080](http://127.0.0.1:8080), not a `file://` page.

## Browser Requirements

Camera and hand tracking need a current Chrome, Edge, or Safari on a secure page (`http://127.0.0.1` is accepted). Speech recognition is the `SpeechRecognition` API, which is commonly available in Chrome and is not available in every browser. The page says so when it is missing. Text-to-speech uses whatever voices the browser has installed.

## Camera Permissions

The camera stays off until you press Start Camera. If permission is denied, the page asks you to allow it in the browser settings. If no camera is connected, it says the camera is unavailable.

Camera access is used for sign recognition. 2Sign does not record or store the video. A frame is sent to this computer’s server only when you press Capture, Translate, or Upload. If a Sign-Speak key is configured, short video slices are sent to that service while live translation is on.

## Supported Sign Vocabulary

On-device hand matching covers a small list, including HELLO, THANK YOU, YES, NO, HELP, PLEASE, GOOD, BAD, I, YOU, NAME, WATER, and FOOD. The Translate page lists the full on-device set. That matcher is not complete sign language.

The server glossary for an optional Roboflow model uses: `hello`, `thank_you`, `yes`, `no`, `help`, `sorry`, `please`, `water`, `food`, `hospital`, `school`, `home`, `emergency`, `good`, `need`, `stop`.

## BIM Translate engine

Translate prefers a landmark template matcher built from the filmed clips in `web/videos`. It tracks the hands and shoulders on the server (`services/bim_tracker.py`), aligns the last few seconds against each sign with DTW (`services/bim_match.py`), and only shows a sign when it is a close match, clearly ahead of the runner-up, and held for a moment. Anything less shows nothing rather than a wrong guess. Roboflow stays as a fallback when the templates are missing.

```
pip install -r requirements.txt
python3 scripts/extract_bim_landmarks.py     # track every clip (re-run after adding videos)
python3 scripts/build_bim_templates.py       # writes models/bim_templates.npz
python3 scripts/test_bim_match_stream.py     # replay the clips through the live path
```

Set `BIM_MATCH_TAU` (lower is stricter) or `BIM_MATCH_RATIO` in `.env` to tune the accept rule. The templates come from one signer, so accuracy on other signers will be lower than the replay numbers. Adding clips from more signers is the most effective way to improve it.

### Sentences and wording

Signs recognised within a few seconds of each other are joined into one sentence by `web/bim-grammar.js`. It only rewrites patterns that are unambiguous (for example `I` + `MISS` + `YOU` becomes "I miss you."). Any other combination is shown as the plain sign words in the order they were signed, so the app never adds a verb the signer did not produce. The grammar rules and every sign's English, Malay, Chinese and Tamil wording are written by the project, not taken from an interpreter organisation, so have a BIM interpreter (for example through [JUPEBIM](https://www.jupebim.com/)) review them before relying on them.

`services/translation_service.py` is the single source of truth for sign wording. After editing it run:

```
python3 scripts/sync_glossary.py                 # copies it into web/2sign.js
python3 -m unittest discover -s tests -t .       # fails if the vocabulary, labels or glossary disagree
node --test tests/grammar.test.js                # sentence rules
```

The bimsigner LSTM is off unless `BIM_LSTM_ENABLED=1`.

## Known Limitations

- Hand landmarks do not by themselves understand sign language.
- The on-device scores are a shape match, not accuracy against labelled test data.
- Live Sign-Speak reads American Sign Language and returns English. It is not a BIM model.
- Malay, Chinese, and the other glossary lines are stored phrases, not a live translation API.
- 2Sign does not contact emergency services and does not replace an interpreter.

## Future Improvements

- Connect a general translation API on the server, still without putting the key in the browser
- Replace the on-device matcher with a trained sign model behind the same recognition request
- Add real sign photos or videos to Learn cards that are currently placeholders

## Privacy

Camera and microphone data are not saved by 2Sign. Conversation text stays in this browser. Translation rows can also be stored in `data/2sign.db` on this computer. See the Privacy page in the app for the same explanation.

## Project Structure

- `web/` — website
- `server.py` — static files, SQLite, recognition, and the Sign-Speak relay
- `services/` — Roboflow, Sign-Speak, and the local glossary
- `routes/recognition.py` — recognition request
- `app/` — Android prototype

---

Academic Android prototype that bridges communication between Malaysian Sign Language (BIM) users and people who do not understand BIM. It talks to the 2Sign server in this repository (`server.py`); it has no recognition model of its own.

## Stack

- Kotlin · Jetpack Compose · Material 3 · MVVM
- CameraX · Retrofit · OkHttp (including WebSockets) · Coroutines
- DataStore · Room · Android Text-to-Speech

## Open in Android Studio

1. Open this folder as an Android project (Gradle sync).
2. Use JDK 17 (Android Studio’s bundled JBR is fine).
3. Run the `app` configuration on an emulator or device (camera required for Translate).

**Application ID:** `com.signbridge.app`  
**minSdk:** 26 · **targetSdk / compileSdk:** 35

## Connecting the app to the server

Start the server (`python3 server.py`), then add these to the gitignored `local.properties` in the project root (see `local.properties.example`):

```properties
sdk.dir=/path/to/Android/sdk

# Address of the 2Sign server, with a trailing slash.
#   Android emulator -> your computer:  http://10.0.2.2:8080/
#   Real phone on the same Wi-Fi:       http://<computer-LAN-IP>:8080/
TRANSLATION_API_BASE_URL=http://10.0.2.2:8080/

# true = built-in sample result (UI development only)
# false = use the server
USE_MOCK_TRANSLATION=false
```

- The server listens on `127.0.0.1` by default, which the emulator can reach through `10.0.2.2`. A real phone needs `TWOSIGN_HOST=0.0.0.0 python3 server.py`. That exposes every endpoint, including Roboflow-backed recognition, to the local network, so only do it on a network you trust.
- Debug builds allow plain `http://`. Release builds do not (`usesCleartextTraffic=false`), so a release build needs the server behind HTTPS.
- `TRANSLATION_API_KEY` is optional. The server does not check it; it is sent as `X-API-Key` for a reverse proxy in front of the server.
- `local.properties` is listed in `.gitignore` and must not be committed.

## Two ways to translate

**Photo.** Takes one picture and posts it to `POST /api/recognize`. The server answers from its Roboflow model, so this needs `ROBOFLOW_*` set in the server `.env` (or `DEMO_MODE=true`, which the app labels as a sample). One photo cannot show movement, so this path does not use the landmark matcher.

**Live.** Streams small JPEG frames (about 640 px wide, around ten per second at most) over the `/api/bim-match` WebSocket. The server finds the hands and shoulders itself, matches them against the filmed signs, and replies with the signs it is sure about. The app composes them into a sentence with the same grammar as the web page (`BimGrammar.kt` is a port of `web/bim-grammar.js`). The phone does no landmark tracking, so MediaPipe is not needed in the app. This uses the same matcher and thresholds as the website, so it has the same limits: only some of the filmed signs are recognised reliably, and the result depends on the signer and lighting. Portrait frames are centred on a black 4:3 canvas because the matcher's measurements depend on the picture's aspect ratio and the reference clips are landscape.

Live needs the server's sign templates (`models/bim_templates.npz`) and MediaPipe installed on the server.

## Architecture overview

```
Photo: Camera → TranslateViewModel → TranslationRepositoryImpl → TranslationApi → POST /api/recognize
Live:  Camera → LiveFrameAnalyzer → LiveMatchClient ⇄ /api/bim-match → LiveTranslateViewModel → SentenceBuilder / BimGrammar → UI
```

- `TranslationRepository` (interface), `TranslationRepositoryImpl` (server), `MockTranslationRepository` (**development mock only**)
- `data/catalog/SignCatalog.kt` is generated from the shared glossary by `scripts/sync_glossary.py`. Do not edit it by hand; `tests/test_android_catalog.py` fails if it drifts.
- `BimGrammar.kt` must be changed together with `web/bim-grammar.js`. `BimGrammarTest` and `tests/grammar.test.js` hold the same cases.

## Status

The Android code has not been built or run on a device in this repository's development environment (no Android SDK there), so treat the first Gradle build as the first test. Wording and grammar have not been reviewed by a BIM interpreter.

## Web prototype

The browser app lives in `web/` and is served by `server.py` together with the local history database. Camera recognition calls Roboflow from that server so the API key never reaches the browser.

### Run 2Sign

From the project folder:

```bash
python3 server.py
```

Then open [http://127.0.0.1:8080](http://127.0.0.1:8080). Use that address (not a `file://` page) so the browser can access the camera.

### Live translation

Translate uses [Sign-Speak](https://www.sign-speak.com), an existing sign-to-text product. While the camera is on, short video slices go to this server, and the server sends them to Sign-Speak. Recognized words show on the translation line as they arrive. Sign-Speak reads American Sign Language and returns English. It is not a Malaysian Sign Language (BIM) model.

1. Create a key at [https://client.sign-speak.com](https://client.sign-speak.com).
2. Put it in `.env` as `SIGN_SPEAK_API_KEY`. Do not put it in the web files.
3. Restart `python3 server.py`.
4. Open Translate and turn the camera on. Signed sentences appear as text.

No Node.js or npm install is required. This project already has a Python server, and the Roboflow call was added there.

### How to configure Roboflow

Cursor cannot create a Roboflow API key. You get it from your own Roboflow account.

1. Create a Roboflow account at [https://roboflow.com](https://roboflow.com).
2. Create or select a workspace.
3. Create or import a Malaysian Sign Language (BIM) dataset. The classes below are vocabulary placeholders. A result for one of them is only meaningful after the model is trained with that class.
4. Train a classification or object-detection model on that dataset.
5. Deploy the model and note the model id and version number.
6. In Roboflow, open your account settings and copy the private API key.
7. In this project folder, copy the example environment file and put the key only in `.env`:

```bash
cp .env.example .env
```

```bash
ROBOFLOW_API_KEY=your_api_key_here
ROBOFLOW_MODEL=bim-sign-language
ROBOFLOW_VERSION=1
ROBOFLOW_TASK=detect
CONFIDENCE_THRESHOLD=0.60
DEMO_MODE=false
```

Use `ROBOFLOW_TASK=classify` when the deployed model is a classification model (`classify.roboflow.com`). Use `detect` for an object-detection model (`detect.roboflow.com`).

`ROBOFLOW_MODEL` is the model slug from the Roboflow deploy page, not a name invented here. `ROBOFLOW_VERSION` is the version number, often `1`.

8. Start the backend:

```bash
python3 server.py
```

9. Open Translate, press **Start Camera**, allow the camera, hold a sign, then press **Recognize**.

### Demo mode

Set this in `.env` when you want to demonstrate the screens before a model is connected:

```bash
DEMO_MODE=true
```

Restart `python3 server.py` after changing `.env`. The page shows **Demo Mode** and labels the card as a sample. Those predictions are not from Roboflow.

Set `DEMO_MODE=false` to send frames to the real inference API. An empty `ROBOFLOW_API_KEY` will not call Roboflow; the page shows that the model is not configured yet.

### API

`POST /api/recognize` accepts a camera image (`multipart/form-data` field `image`). The browser does not send the API key.

```json
{ "success": true, "prediction": "hello", "confidence": 0.94 }
```

`GET /api/recognition/status` tells the page whether demo mode is on. It does not include the API key.

The server keeps the highest-confidence Roboflow class. If nothing is detected, or the score is below `CONFIDENCE_THRESHOLD`, the response has `"success": false`.

Known class names are mapped to readable text and a small local glossary for English, Bahasa Melayu, Mandarin, and Tamil. That glossary is not an external translation API. Unknown model classes are shown as labels and are not given a made-up translation.

### What still has to be trained in Roboflow

2Sign does not recognise BIM signs until you connect a model that was trained on BIM images. The built-in names are:

`hello`, `thank_you`, `yes`, `no`, `help`, `sorry`, `please`, `water`, `food`, `hospital`, `school`, `home`, `emergency`, `good`, `need`, `stop`

Class names in Roboflow should match those ids (underscores, not spaces) so the glossary can label them. Training, labelling, and deployment happen in Roboflow, not in this repository.

### Keeping the API key out of Git

`.env` is listed in `.gitignore`. Do not commit it. Check before you commit:

```bash
git status
git check-ignore -v .env
```

`git status` should not list `.env`. If it does, run `git rm --cached .env` and do not force-add it. The example file `.env.example` has an empty key and is safe to commit.

### Web test checklist

1. Camera permission — deny the prompt and confirm the page asks you to allow camera access.
2. Camera start — Start Camera shows the live preview.
3. Camera stop — Stop Camera ends the preview.
4. Image capture — Recognize sends one frame. In demo mode the card is labelled Demo Mode.
5. Backend connection — `http://127.0.0.1:8080/api/recognition/status` returns JSON and no API key.
6. Roboflow connection — with `DEMO_MODE=false` and a real key, a frame returns a model prediction or a clear configuration error.
7. Valid prediction — a trained class above the threshold shows the sign, confidence, and translation.
8. No prediction — an empty frame says no sign was detected.
9. Low confidence — a weak score says confidence is low and does not treat the class as a result.
10. Invalid API key — a wrong key shows a configuration message, not the key itself.
11. Model unavailable — a wrong model id says the model was not found.
12. Mobile responsiveness — the Translate layout stacks and the three buttons stay usable.
13. Translation selection — changing Output language updates the same result (English, Bahasa Melayu, Mandarin, Tamil, and the extra languages already in the glossary).
14. Demo mode — `DEMO_MODE=true` is labelled on screen; `DEMO_MODE=false` uses Roboflow.

### Limitations

- A connected model only predicts classes it was trained on. The vocabulary list is not a trained recognizer.
- Roboflow sees the captured frame. Pictures are not stored in the local database.
- The Malay, Mandarin, and Tamil lines are a local glossary for the placeholder vocabulary. They are not a live translation API.
- Hand outlines on the preview come from the existing browser hand tracker. They do not decide the Roboflow result.
- Practice still uses the older on-device matching exercise. Translate is the Roboflow path.

## Tests

```bash
./gradlew test
```

Unit tests cover repository behaviour (mocked), error mapping, result models, route helpers, and API URL normalization — without calling a real translation API.
