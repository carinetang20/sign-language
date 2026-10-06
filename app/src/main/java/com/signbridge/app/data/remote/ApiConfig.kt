package com.signbridge.app.data.remote

import com.signbridge.app.BuildConfig

/**
 * Central API configuration.
 * Values come from BuildConfig / local.properties — never from UI or Logcat.
 *
 * The base URL is the address of the 2Sign server (server.py), for example
 * `http://10.0.2.2:8080/` from the Android emulator.
 */
object ApiConfig {
    /** Marker used when no server address has been configured. */
    const val TODO_API_BASE_URL = "TODO_API_BASE_URL"

    val baseUrl: String
        get() = BuildConfig.TRANSLATION_API_BASE_URL.ifBlank { TODO_API_BASE_URL }

    /** Optional. The 2Sign server does not require a key; sent only when set. */
    val apiKey: String
        get() = BuildConfig.TRANSLATION_API_KEY

    val connectTimeoutMs: Long
        get() = BuildConfig.API_CONNECT_TIMEOUT_MS

    val readTimeoutMs: Long
        get() = BuildConfig.API_READ_TIMEOUT_MS

    val writeTimeoutMs: Long
        get() = BuildConfig.API_WRITE_TIMEOUT_MS

    val useMockTranslation: Boolean
        get() = BuildConfig.USE_MOCK_TRANSLATION

    /** True once a real server address has been set. */
    fun isConfigured(): Boolean = isRealUrl(baseUrl)

    internal fun isRealUrl(url: String): Boolean =
        url.isNotBlank() &&
            url != TODO_API_BASE_URL &&
            !url.startsWith("TODO_", ignoreCase = true)

    /** Why live translation cannot start, or null when it can. */
    fun liveUnavailableReason(): String? = when {
        useMockTranslation || !isConfigured() ->
            "Live translation needs the 2Sign server. Set TRANSLATION_API_BASE_URL and " +
                "USE_MOCK_TRANSLATION=false in local.properties, then rebuild."
        else -> null
    }

    /**
     * Safe status label for Settings — never includes the API key.
     */
    fun connectionStatusLabel(): String = when {
        useMockTranslation -> "Translation Service: Development Mock"
        isConfigured() -> "Translation Service: Server configured"
        else -> "Translation Service: Not Configured"
    }
}
