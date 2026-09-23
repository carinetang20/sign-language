package com.signbridge.app.data.remote

import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

/**
 * Builds Retrofit / OkHttp clients for the translation API.
 * Auth headers are placeholders until provider documentation is available.
 */
object ApiClient {

    fun createOkHttpClient(): OkHttpClient {
        val logging = HttpLoggingInterceptor().apply {
            // BODY logging can leak payloads; keep BASIC and never log the API key.
            level = HttpLoggingInterceptor.Level.BASIC
        }

        val authInterceptor = Interceptor { chain ->
            val original = chain.request()
            val builder = original.newBuilder()
            // TODO: Replace authentication header according to provider documentation.
            // Example patterns (DO NOT assume which one applies):
            //   Authorization: Bearer <key>
            //   X-API-Key: <key>
            // Never log ApiConfig.apiKey.
            val key = ApiConfig.apiKey
            if (key.isNotBlank()) {
                // Placeholder header name — replace when docs are available.
                builder.header("TODO-API-Key-Header", key)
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
     * Retrofit requires a trailing slash and a parseable HTTP(S) URL.
     * Placeholder TODO_API_BASE_URL is normalized to a non-routable stub so the
     * client can be constructed without pretending a real endpoint exists.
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
