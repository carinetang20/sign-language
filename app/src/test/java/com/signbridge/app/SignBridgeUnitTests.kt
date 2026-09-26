package com.signbridge.app

import com.google.common.truth.Truth.assertThat
import com.signbridge.app.data.model.TranslationError
import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.model.TranslationResult
import com.signbridge.app.data.remote.ApiClient
import com.signbridge.app.data.remote.ApiErrorMapper
import com.signbridge.app.data.repository.MockTranslationRepository
import com.signbridge.app.ui.navigation.Routes
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response
import java.net.SocketTimeoutException
import java.net.UnknownHostException

class TranslationResultTest {
    @Test
    fun confidence_can_be_null() {
        val result = TranslationResult(
            detectedSign = "HELLO",
            translatedText = "Hello",
            confidence = null
        )
        assertThat(result.confidence).isNull()
        assertThat(result.detectedSign).isEqualTo("HELLO")
    }

    @Test
    fun confidence_is_preserved_when_provided() {
        val result = TranslationResult("HELLO", "Hello", 0.94f)
        assertThat(result.confidence).isWithin(0.001f).of(0.94f)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class MockTranslationRepositoryTest {
    private val repo = MockTranslationRepository()

    @Test
    fun translateSign_returnsHelloSample() = runTest {
        val result = repo.translateSign(
            TranslationInput(imageBytes = byteArrayOf(1, 2, 3))
        ).getOrThrow()
        assertThat(result.detectedSign).isEqualTo("HELLO")
        assertThat(result.translatedText).contains("Hello")
        assertThat(result.confidence).isWithin(0.001f).of(0.94f)
    }

    @Test
    fun translateSign_rejectsEmptyImage() = runTest {
        val failure = repo.translateSign(TranslationInput(imageBytes = byteArrayOf()))
            .exceptionOrNull()
        assertThat(failure).isInstanceOf(TranslationError.InvalidImage::class.java)
    }

    @Test
    fun testConnection_succeeds_in_mock() = runTest {
        assertThat(repo.testConnection().isSuccess).isTrue()
    }
}

class ApiErrorMapperTest {
    @Test
    fun maps_no_internet() {
        assertThat(ApiErrorMapper.map(UnknownHostException()))
            .isInstanceOf(TranslationError.NoInternet::class.java)
    }

    @Test
    fun maps_timeout() {
        assertThat(ApiErrorMapper.map(SocketTimeoutException()))
            .isInstanceOf(TranslationError.Timeout::class.java)
    }

    @Test
    fun maps_http_codes() {
        assertThat(ApiErrorMapper.mapHttp(401)).isInstanceOf(TranslationError.Unauthorized::class.java)
        assertThat(ApiErrorMapper.mapHttp(403)).isInstanceOf(TranslationError.Forbidden::class.java)
        assertThat(ApiErrorMapper.mapHttp(404)).isInstanceOf(TranslationError.NotFound::class.java)
        assertThat(ApiErrorMapper.mapHttp(429)).isInstanceOf(TranslationError.RateLimited::class.java)
        assertThat(ApiErrorMapper.mapHttp(500)).isInstanceOf(TranslationError.ServerError::class.java)
        assertThat(ApiErrorMapper.mapHttp(400)).isInstanceOf(TranslationError.BadRequest::class.java)
    }

    @Test
    fun user_messages_are_friendly() {
        val message = ApiErrorMapper.userMessage(
            HttpException(Response.error<Unit>(401, okhttp3.ResponseBody.create(null, "")))
        )
        assertThat(message).doesNotContain("{")
        assertThat(message).contains("API key")
    }
}

class ApiClientTest {
    @Test
    fun normalizeBaseUrl_uses_stub_for_todo_placeholder() {
        val url = ApiClient.normalizeBaseUrl("TODO_API_BASE_URL")
        assertThat(url).startsWith("https://invalid.invalid")
        assertThat(url).endsWith("/")
    }

    @Test
    fun normalizeBaseUrl_appends_slash() {
        assertThat(ApiClient.normalizeBaseUrl("https://example.com/api"))
            .isEqualTo("https://example.com/api/")
    }
}

class NavigationRoutesTest {
    @Test
    fun history_detail_route_formats_id() {
        assertThat(Routes.historyDetail(42)).isEqualTo("history_detail/42")
    }

    @Test
    fun bottom_routes_are_stable() {
        assertThat(Routes.HOME).isEqualTo("home")
        assertThat(Routes.TRANSLATE).isEqualTo("translate")
        assertThat(Routes.SETTINGS).isEqualTo("settings")
    }
}

class TranslateLoadingStateTest {
    @Test
    fun duplicate_request_guard_flag_starts_false() {
        val state = com.signbridge.app.ui.screens.camera.TranslateUiState()
        assertThat(state.isTranslating).isFalse()
        assertThat(state.result).isNull()
    }
}
