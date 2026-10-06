package com.signbridge.app.data.repository

import com.google.common.truth.Truth.assertThat
import com.signbridge.app.data.model.TranslationError
import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.remote.DefaultImageRequestBuilder
import com.signbridge.app.data.remote.TranslationApi
import com.signbridge.app.data.remote.TranslationResponse
import io.mockk.mockk
import kotlinx.coroutines.test.runTest
import org.junit.Test

/**
 * Tests for [TranslationRepositoryImpl] using mocked API responses
 * (no real network calls).
 *
 * Without a server address in BuildConfig, translateSign fails fast with
 * NotConfigured, which is the safe default.
 */
class TranslationRepositoryImplTest {

    private val api = mockk<TranslationApi>(relaxed = true)
    private val repo = TranslationRepositoryImpl(api, DefaultImageRequestBuilder())

    @Test
    fun translateSign_fails_when_server_not_configured() = runTest {
        val result = repo.translateSign(TranslationInput(byteArrayOf(1)))
        assertThat(result.exceptionOrNull())
            .isInstanceOf(TranslationError.NotConfigured::class.java)
    }

    @Test
    fun translateSign_rejects_empty_image_before_network() = runTest {
        val result = repo.translateSign(TranslationInput(byteArrayOf()))
        assertThat(result.exceptionOrNull())
            .isInstanceOf(TranslationError.InvalidImage::class.java)
    }

    @Test
    fun maps_successful_recognition() {
        val result = repo.mapResponse(
            TranslationResponse(
                success = true,
                prediction = "thank_you",
                label = "Thank you",
                translatedText = "Terima kasih",
                confidence = 0.91f,
                knownVocabulary = true
            )
        ).getOrThrow()
        assertThat(result.detectedSign).isEqualTo("Thank you")
        assertThat(result.translatedText).isEqualTo("Terima kasih")
        assertThat(result.confidence).isWithin(0.001f).of(0.91f)
        assertThat(result.isDemo).isFalse()
    }

    @Test
    fun demo_predictions_are_flagged() {
        val result = repo.mapResponse(
            TranslationResponse(success = true, prediction = "hello", label = "Hello", demo = true)
        ).getOrThrow()
        assertThat(result.isDemo).isTrue()
        assertThat(result.translatedText).isEqualTo("Hello")
    }

    @Test
    fun no_sign_and_low_confidence_become_empty_translation_with_server_message() {
        val failure = repo.mapResponse(
            TranslationResponse(success = false, code = "low_confidence", message = "Try again.")
        ).exceptionOrNull()
        assertThat(failure).isInstanceOf(TranslationError.EmptyTranslation::class.java)
        assertThat((failure as TranslationError).userMessage).isEqualTo("Try again.")
    }

    @Test
    fun empty_response_becomes_empty_translation_error() {
        assertThat(repo.mapResponse(TranslationResponse()).exceptionOrNull())
            .isInstanceOf(TranslationError.EmptyTranslation::class.java)
    }

    @Test
    fun class_outside_the_glossary_is_unsupported() {
        val failure = repo.mapResponse(
            TranslationResponse(success = true, prediction = "mystery", knownVocabulary = false)
        ).exceptionOrNull()
        assertThat(failure).isInstanceOf(TranslationError.UnsupportedSign::class.java)
    }

    @Test
    fun http_failures_use_the_server_message() {
        val body = """{"success":false,"code":"not_configured","message":"Add a Roboflow model."}"""
        val error = repo.mapHttpFailure(503, body)
        assertThat(error).isInstanceOf(TranslationError.NotConfigured::class.java)
        assertThat(error.userMessage).isEqualTo("Add a Roboflow model.")
    }

    @Test
    fun http_failures_without_a_readable_body_use_generic_messages() {
        assertThat(repo.mapHttpFailure(502, "<html>")).isInstanceOf(TranslationError.ServerError::class.java)
        assertThat(repo.mapHttpFailure(404, null)).isInstanceOf(TranslationError.NotFound::class.java)
    }
}
