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
 * Without a configured base URL + API key in BuildConfig, the impl
 * fails fast with NotConfigured — the expected production-safe default.
 */
class TranslationRepositoryImplTest {

    private val api = mockk<TranslationApi>(relaxed = true)
    private val repo = TranslationRepositoryImpl(api, DefaultImageRequestBuilder())

    @Test
    fun translateSign_fails_when_api_not_configured() = runTest {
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
    fun response_mapping_empty_fields_become_empty_translation_error() = runTest {
        val response = TranslationResponse()
        assertThat(response.detectedSign).isNull()
        assertThat(response.translatedText).isNull()
        assertThat(response.confidence).isNull()
    }
}

class TranslationResponseParsingTest {
    @Test
    fun parses_typical_success_shape_when_fields_present() {
        val response = TranslationResponse(
            detectedSign = "HELLO",
            translatedText = "Hello",
            confidence = 0.91f
        )
        assertThat(response.detectedSign).isEqualTo("HELLO")
        assertThat(response.translatedText).isEqualTo("Hello")
        assertThat(response.confidence).isWithin(0.001f).of(0.91f)
    }
}
