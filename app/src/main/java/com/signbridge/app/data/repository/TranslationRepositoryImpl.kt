package com.signbridge.app.data.repository

import com.google.gson.Gson
import com.signbridge.app.data.model.TranslationError
import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.model.TranslationResult
import com.signbridge.app.data.remote.ApiConfig
import com.signbridge.app.data.remote.ApiErrorMapper
import com.signbridge.app.data.remote.ImageRequestBuilder
import com.signbridge.app.data.remote.TranslationApi
import com.signbridge.app.data.remote.TranslationResponse
import kotlinx.coroutines.CancellationException
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.HttpException

/**
 * Single-photo translation through the 2Sign server's `POST /api/recognize`.
 *
 * The server answers from its Roboflow model, so this path only works when that
 * model is configured there (or the server is in its labelled demo mode). Live
 * recognition with the landmark matcher goes through [com.signbridge.app.data.live.LiveMatchClient].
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
            val prepared = imageRequestBuilder.prepare(input)
            val image = MultipartBody.Part.createFormData(
                "image",
                prepared.fileName,
                prepared.bytes.toRequestBody(prepared.mimeType.toMediaType())
            )
            val language = MultipartBody.Part.createFormData("language", input.language)
            mapResponse(api.recognize(image, language))
        } catch (e: CancellationException) {
            throw e
        } catch (e: HttpException) {
            Result.failure(mapHttpFailure(e.code(), e.response()?.errorBody()?.string()))
        } catch (t: Throwable) {
            Result.failure(ApiErrorMapper.map(t))
        }
    }

    override suspend fun testConnection(): Result<Unit> {
        if (!ApiConfig.isConfigured()) {
            return Result.failure(TranslationError.NotConfigured())
        }
        return try {
            if (api.health().ok == true) {
                Result.success(Unit)
            } else {
                Result.failure(TranslationError.Unavailable())
            }
        } catch (e: CancellationException) {
            throw e
        } catch (t: Throwable) {
            Result.failure(ApiErrorMapper.map(t))
        }
    }

    internal fun mapResponse(response: TranslationResponse): Result<TranslationResult> {
        val prediction = response.prediction?.trim().orEmpty()
        if (response.success != true || prediction.isEmpty()) {
            return Result.failure(failureFor(response))
        }
        if (response.knownVocabulary == false) {
            return Result.failure(TranslationError.UnsupportedSign())
        }

        val sign = response.label?.trim().orEmpty().ifEmpty { prediction }
        val text = response.translatedText?.trim().orEmpty().ifEmpty { sign }
        return Result.success(
            TranslationResult(
                detectedSign = sign,
                translatedText = text,
                confidence = response.confidence,
                timestamp = System.currentTimeMillis(),
                isDemo = response.demo == true
            )
        )
    }

    private fun failureFor(response: TranslationResponse): TranslationError {
        val message = response.message?.trim().orEmpty()
        return when (response.code) {
            "invalid_image" ->
                if (message.isEmpty()) TranslationError.InvalidImage() else TranslationError.InvalidImage(message)
            else ->
                if (message.isEmpty()) TranslationError.EmptyTranslation() else TranslationError.EmptyTranslation(message)
        }
    }

    internal fun mapHttpFailure(status: Int, body: String?): TranslationError {
        val message = serverMessage(body)
        val fallback = ApiErrorMapper.mapHttp(status)
        if (message == null) return fallback
        return when (status) {
            400 -> TranslationError.InvalidImage(message)
            401 -> TranslationError.Unauthorized(message)
            404 -> TranslationError.NotFound(message)
            503 -> TranslationError.NotConfigured(message)
            in 500..599 -> TranslationError.ServerError(message)
            else -> fallback
        }
    }

    private fun serverMessage(body: String?): String? {
        if (body.isNullOrBlank()) return null
        return try {
            Gson().fromJson(body, TranslationResponse::class.java)?.message?.trim()?.ifEmpty { null }
        } catch (_: Exception) {
            null
        }
    }
}
