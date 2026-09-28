# SignBridge

Academic Android prototype that bridges communication between Malaysian Sign Language (BIM) users and people who do not understand BIM — using an **external third-party translation API** (not a custom trained model).

## Stack

- Kotlin · Jetpack Compose · Material 3 · MVVM
- CameraX · Retrofit · OkHttp · Coroutines
- DataStore · Room · Android Text-to-Speech

## Open in Android Studio

1. Open this folder as an Android project (Gradle sync).
2. Use JDK 17 (Android Studio’s bundled JBR is fine).
3. Run the `app` configuration on an emulator or device (camera required for Translate).

**Application ID:** `com.signbridge.app`  
**minSdk:** 26 · **targetSdk / compileSdk:** 35

## API key configuration (important)

**Never hard-code a real API key in Kotlin, XML, or commit it to Git.**

1. Copy the example below into your local (gitignored) `local.properties` file in the project root.
2. Android Studio usually already creates `local.properties` with `sdk.dir=...`. Add the keys underneath.

```properties
sdk.dir=/path/to/Android/sdk

# Your translation provider API key (keep secret)
TRANSLATION_API_KEY=YOUR_API_KEY_HERE

# TODO: Replace with the real base URL from the provider documentation.
# Do not invent a working endpoint.
TRANSLATION_API_BASE_URL=TODO_API_BASE_URL

# true = MockTranslationRepository (UI development only)
# false = TranslationRepositoryImpl (requires real API config)
USE_MOCK_TRANSLATION=true
```

These values are injected into `BuildConfig` at build time:

- `BuildConfig.TRANSLATION_API_KEY`
- `BuildConfig.TRANSLATION_API_BASE_URL`
- `BuildConfig.USE_MOCK_TRANSLATION`

`local.properties` is listed in `.gitignore` and must not be committed.

### Security note

Even with BuildConfig, keys inside a mobile APK can potentially be extracted. If the provider requires a secret server-side key, the architecture can later insert a backend proxy:

`App → TranslationRepository → Backend → External API`

without rewriting the UI.

## Architecture overview

```
Camera → TranslateViewModel → TranslationRepository → TranslationApi → Third-party API
                                      ↓
                              TranslationResult → UI
```

Provider-independent contract:

- `TranslationRepository` (interface)
- `MockTranslationRepository` — **DEVELOPMENT MOCK ONLY**
- `TranslationRepositoryImpl` — Retrofit-backed (placeholders until docs arrive)

When you provide API documentation, update mainly:

- `ApiConfig` / `local.properties`
- `TranslationApi`
- `ApiModels` / auth headers in `ApiClient`
- `ImageRequestBuilder`
- `TranslationRepositoryImpl` mapping

UI screens should not need redesign.

## Current API status

No provider documentation is checked in yet. Endpoints, headers, and request/response fields are **explicit TODOs**. The app defaults to **mock mode** so you can exercise the full UI flow (capture → loading → result → speak / save / history).

Mock sample result:

- Detected Sign: `HELLO`
- Translation: `Hello`
- Confidence: `94%`

## Web prototype

The browser app lives in `web/` and is served by `server.py` together with the local history database. Camera recognition calls Roboflow from that server so the API key never reaches the browser.

### Run SignBridge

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

SignBridge does not recognise BIM signs until you connect a model that was trained on BIM images. The built-in names are:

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
