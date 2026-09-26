package com.signbridge.app.data.model

/**
 * Catalog entry for Learn / Supported Signs screens.
 * Placeholder list only — final support must come from the API provider.
 */
data class Sign(
    val id: String,
    val name: String,
    val englishMeaning: String,
    val description: String,
    /** Optional provider-specific identifier once API docs are available. */
    val apiIdentifier: String? = null,
    val imageResHint: String? = null
)
