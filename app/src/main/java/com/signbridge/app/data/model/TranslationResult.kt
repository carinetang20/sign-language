package com.signbridge.app.data.model

/**
 * Domain result shown in the UI after a successful translation.
 * [confidence] is nullable — never invent a value if the API omits it.
 */
data class TranslationResult(
    val detectedSign: String,
    val translatedText: String,
    val confidence: Float? = null,
    val timestamp: Long = System.currentTimeMillis()
)
