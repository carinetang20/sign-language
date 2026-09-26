package com.signbridge.app.data.remote

import com.signbridge.app.BuildConfig

/**
 * Central API configuration.
 * Values come from BuildConfig / local.properties — never from UI or Logcat.
 */
object ApiConfig {
    /**
     * TODO: Replace with actual API endpoint from provider documentation.
     * Do not invent a working URL.
     */
    const val TODO_API_BASE_URL = "TODO_API_BASE_URL"

    val baseUrl: String
        get() = BuildConfig.TRANSLATION_API_BASE_URL.ifBlank { TODO_API_BASE_URL }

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

    /** True when a non-placeholder base URL and non-blank API key are present. */
    fun isConfigured(): Boolean {
        val urlReady = baseUrl.isNotBlank() &&
            baseUrl != TODO_API_BASE_URL &&
            !baseUrl.startsWith("TODO_", ignoreCase = true)
        val keyReady = apiKey.isNotBlank()
        return urlReady && keyReady
    }

    /**
     * Safe status label for Settings — never includes the API key.
     */
    fun connectionStatusLabel(): String = when {
        useMockTranslation -> "Translation Service: Development Mock"
        isConfigured() -> "Translation Service: Connected"
        else -> "Translation Service: Not Configured"
    }
}
