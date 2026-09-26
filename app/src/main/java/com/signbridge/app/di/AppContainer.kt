package com.signbridge.app.di

import android.content.Context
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
 * Swap mock ↔ real repository here when the API is connected.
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

    /**
     * DEVELOPMENT MOCK ONLY when [ApiConfig.useMockTranslation] is true.
     * Set USE_MOCK_TRANSLATION=false in local.properties and configure the
     * real base URL + key to use [TranslationRepositoryImpl].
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
