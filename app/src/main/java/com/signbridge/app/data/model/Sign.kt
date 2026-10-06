package com.signbridge.app.data.model

/**
 * Catalog entry for Learn / Supported Signs screens.
 * Entries are generated into SignCatalog from the shared 2Sign glossary.
 */
data class Sign(
    val id: String,
    val name: String,
    val englishMeaning: String,
    val description: String,
    /** Optional provider-specific identifier once API docs are available. */
    val apiIdentifier: String? = null,
    val imageResHint: String? = null,
    /** Bahasa Melayu wording, used when composing Malay sentences. */
    val malayMeaning: String = ""
)
