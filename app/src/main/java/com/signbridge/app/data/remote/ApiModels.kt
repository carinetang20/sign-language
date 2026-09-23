package com.signbridge.app.data.remote

/**
 * Placeholder request / response DTOs for Retrofit.
 *
 * TODO: Replace fields according to provider documentation.
 * Do not invent provider-specific field names as production contracts.
 */
data class TranslationRequest(
    // TODO: Replace request body according to provider documentation.
    val placeholderNote: String = "TODO: Replace request body according to provider documentation."
)

data class TranslationResponse(
    // TODO: Replace response model according to provider documentation.
    val placeholderNote: String? = null,
    val detectedSign: String? = null,
    val translatedText: String? = null,
    val confidence: Float? = null
)
