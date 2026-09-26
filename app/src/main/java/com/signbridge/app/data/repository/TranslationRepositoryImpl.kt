package com.signbridge.app.data.repository

import com.signbridge.app.data.model.TranslationError
import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.model.TranslationResult
import com.signbridge.app.data.remote.ApiConfig
import com.signbridge.app.data.remote.ApiErrorMapper
import com.signbridge.app.data.remote.ImageRequestBuilder
import com.signbridge.app.data.remote.TranslationApi
import com.signbridge.app.data.remote.TranslationRequest
import com.signbridge.app.data.remote.TranslationResponse

/**
 * Real API-backed repository.
 *
 * Until provider documentation is supplied, [translateSign] fails fast with
 * [TranslationError.NotConfigured] rather than calling a fake endpoint.
 *
 * Architecture is ready for:
 *   App → TranslationRepositoryImpl → TranslationApi → External API
 * and later:
 *   App → TranslationRepositoryImpl → Our Backend → External API
 */
class TranslationRepositoryImpl(
    private val api: TranslationApi,
    private val imageRequestBuilder: ImageRequestBuilder
) : TranslationRepository {

    override suspend fun translateSign(input: TranslationInput): Result<TranslationResult> {
        if (input.imageBytes.isEmpty()) {
            return Result.failure(TranslationError.InvalidImage())
        }
        if (!ApiConfig.isConfigured()) {
            return Result.failure(TranslationError.NotConfigured())
        }

        return try {
            // Prepare image in a provider-isolated way.
            val prepared = imageRequestBuilder.prepare(input)

            // TODO: Replace request construction according to provider documentation.
            // Currently we do not invent Base64 / multipart / JSON field mappings.
            @Suppress("UNUSED_VARIABLE")
            val unusedPrepared = prepared

            val response: TranslationResponse = api.translateSign(
                // TODO: Replace request body according to provider documentation.
                TranslationRequest()
            )

            mapResponse(response)
        } catch (t: Throwable) {
            Result.failure(ApiErrorMapper.map(t))
        }
    }

    override suspend fun testConnection(): Result<Unit> {
        // TODO: Implement once the actual provider's health/test endpoint is documented.
        return if (ApiConfig.isConfigured()) {
            // Do not claim success without a real probe.
            Result.failure(TranslationError.Unavailable())
        } else {
            Result.failure(TranslationError.NotConfigured())
        }
    }

    private fun mapResponse(response: TranslationResponse): Result<TranslationResult> {
        // TODO: Replace response mapping according to provider documentation.
        val sign = response.detectedSign?.trim().orEmpty()
        val text = response.translatedText?.trim().orEmpty()

        if (sign.isEmpty() && text.isEmpty()) {
            return Result.failure(TranslationError.EmptyTranslation())
        }

        return Result.success(
            TranslationResult(
                detectedSign = sign.ifEmpty { "UNKNOWN" },
                translatedText = text.ifEmpty { sign },
                confidence = response.confidence, // nullable — do not invent
                timestamp = System.currentTimeMillis()
            )
        )
    }
}
