package com.signbridge.app.data.remote

import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

/**
 * Builds Retrofit / OkHttp clients for the 2Sign server.
 */
object ApiClient {

    fun createOkHttpClient(): OkHttpClient {
        val logging = HttpLoggingInterceptor().apply {
            // BODY logging can leak payloads; keep BASIC and never log the API key.
            level = HttpLoggingInterceptor.Level.BASIC
        }

        val authInterceptor = Interceptor { chain ->
            val builder = chain.request().newBuilder()
            // The 2Sign server ignores this header; it is for a reverse proxy in
            // front of it. Never log ApiConfig.apiKey.
            val key = ApiConfig.apiKey
            if (key.isNotBlank()) {
                builder.header("X-API-Key", key)
            }
            chain.proceed(builder.build())
        }

        return OkHttpClient.Builder()
            .connectTimeout(ApiConfig.connectTimeoutMs, TimeUnit.MILLISECONDS)
            .readTimeout(ApiConfig.readTimeoutMs, TimeUnit.MILLISECONDS)
            .writeTimeout(ApiConfig.writeTimeoutMs, TimeUnit.MILLISECONDS)
            .addInterceptor(authInterceptor)
            .addInterceptor(logging)
            .build()
    }

    fun createRetrofit(client: OkHttpClient = createOkHttpClient()): Retrofit {
        val base = normalizeBaseUrl(ApiConfig.baseUrl)
        return Retrofit.Builder()
            .baseUrl(base)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
    }

    fun createTranslationApi(retrofit: Retrofit = createRetrofit()): TranslationApi =
        retrofit.create(TranslationApi::class.java)

    /**
     * A socket stays open for the whole session, so the read timeout is disabled
     * and a ping keeps idle connections from being dropped by the network.
     */
    fun createWebSocketClient(base: OkHttpClient = createOkHttpClient()): OkHttpClient =
        base.newBuilder()
            .readTimeout(0, TimeUnit.MILLISECONDS)
            .pingInterval(20, TimeUnit.SECONDS)
            .build()

    /** OkHttp opens `http(s)` URLs as WebSockets, so the base URL scheme is kept. */
    fun liveMatchUrl(raw: String = ApiConfig.baseUrl): String =
        normalizeBaseUrl(raw) + "api/bim-match"

    /**
     * Retrofit requires a trailing slash and a parseable HTTP(S) URL.
     * An unset base URL is normalized to a non-routable stub so the client can
     * still be constructed; [ApiConfig.isConfigured] stops requests before use.
     */
    fun normalizeBaseUrl(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() ||
            trimmed == ApiConfig.TODO_API_BASE_URL ||
            trimmed.startsWith("TODO_", ignoreCase = true)
        ) {
            // Non-routable placeholder — not a real service.
            return "https://invalid.invalid/"
        }
        return if (trimmed.endsWith("/")) trimmed else "$trimmed/"
    }
}
