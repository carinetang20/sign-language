package com.signbridge.app.data.remote

/**
 * Response of the 2Sign server's `POST /api/recognize` (see routes/recognition.py).
 * Failures that are not HTTP errors (no sign found, low confidence) come back as
 * `success = false` with a user-facing [message] and a machine-readable [code].
 */
data class TranslationResponse(
    val success: Boolean? = null,
    val prediction: String? = null,
    val label: String? = null,
    val translatedText: String? = null,
    val confidence: Float? = null,
    val knownVocabulary: Boolean? = null,
    val demo: Boolean? = null,
    val message: String? = null,
    val code: String? = null
)

/** Response of `GET /api/health`. */
data class HealthResponse(
    val ok: Boolean? = null
)
