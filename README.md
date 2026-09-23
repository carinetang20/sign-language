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

The earlier browser prototype lives in `web/` and is not part of the Android build.

## Tests

```bash
./gradlew test
```

Unit tests cover repository behaviour (mocked), error mapping, result models, route helpers, and API URL normalization — without calling a real translation API.
