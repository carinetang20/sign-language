package com.signbridge.app.di

import android.content.Context
import com.signbridge.app.data.live.LiveMatchClient
import com.signbridge.app.data.local.AppDatabase
import com.signbridge.app.data.local.HistoryRepository
import com.signbridge.app.data.local.SettingsRepository
import com.signbridge.app.data.remote.ApiClient
import com.signbridge.app.data.remote.ApiConfig
import com.signbridge.app.data.remote.DefaultImageRequestBuilder
import com.signbridge.app.data.repository.MockTranslationRepository
import com.signbridge.app.data.repository.TranslationRepository
import com.signbridge.app.data.repository.TranslationRepositoryImpl
import com.signbridge.app.tts.TextToSpeechManager

/**
 * Lightweight composition root (no Hilt required).
 * Chooses the mock or the real (2Sign server) repository from build config.
 */
class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    val settingsRepository = SettingsRepository(appContext)

    val historyRepository: HistoryRepository by lazy {
        HistoryRepository(AppDatabase.getInstance(appContext).historyDao())
    }

    val textToSpeechManager: TextToSpeechManager by lazy {
        TextToSpeechManager(appContext)
    }

    /** Live frame streaming to the server's landmark matcher. */
    val liveMatchClient: LiveMatchClient by lazy {
        LiveMatchClient(
            httpClient = ApiClient.createWebSocketClient(),
            urlProvider = { ApiClient.liveMatchUrl() }
        )
    }

    /**
     * DEVELOPMENT MOCK ONLY when [ApiConfig.useMockTranslation] is true.
     * Set USE_MOCK_TRANSLATION=false and TRANSLATION_API_BASE_URL in
     * local.properties to use the 2Sign server through [TranslationRepositoryImpl].
     */
    val translationRepository: TranslationRepository by lazy {
        if (ApiConfig.useMockTranslation) {
            MockTranslationRepository()
        } else {
            TranslationRepositoryImpl(
                api = ApiClient.createTranslationApi(),
                imageRequestBuilder = DefaultImageRequestBuilder()
            )
        }
    }
}
