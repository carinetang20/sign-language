package com.signbridge.app.ui.screens.camera

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.signbridge.app.data.local.HistoryRepository
import com.signbridge.app.data.local.SettingsRepository
import com.signbridge.app.data.model.TranslationError
import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.model.TranslationResult
import com.signbridge.app.data.remote.ApiErrorMapper
import com.signbridge.app.data.repository.TranslationRepository
import com.signbridge.app.tts.TextToSpeechManager
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class TranslateUiState(
    val isTranslating: Boolean = false,
    val result: TranslationResult? = null,
    val errorMessage: String? = null,
    val savedToHistory: Boolean = false
)

class TranslateViewModel(
    private val translationRepository: TranslationRepository,
    private val historyRepository: HistoryRepository,
    private val settingsRepository: SettingsRepository,
    private val tts: TextToSpeechManager
) : ViewModel() {

    private val _uiState = MutableStateFlow(TranslateUiState())
    val uiState: StateFlow<TranslateUiState> = _uiState.asStateFlow()

    /**
     * Prevents duplicate API requests from repeated taps while a request is in flight.
     */
    fun translateCapturedImage(imageBytes: ByteArray) {
        if (_uiState.value.isTranslating) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(isTranslating = true, errorMessage = null, result = null, savedToHistory = false)
            }
            val outcome = translationRepository.translateSign(
                TranslationInput(imageBytes = imageBytes)
            )
            outcome.fold(
                onSuccess = { result ->
                    _uiState.update { it.copy(isTranslating = false, result = result) }
                },
                onFailure = { error ->
                    val message = when (error) {
                        is TranslationError -> error.userMessage
                        else -> ApiErrorMapper.userMessage(error)
                    }
                    _uiState.update { it.copy(isTranslating = false, errorMessage = message) }
                }
            )
        }
    }

    fun speakResult() {
        val text = _uiState.value.result?.translatedText ?: return
        viewModelScope.launch {
            if (settingsRepository.textToSpeechEnabled.first()) {
                tts.speak(text)
            }
        }
    }

    fun saveResult() {
        val result = _uiState.value.result ?: return
        viewModelScope.launch {
            historyRepository.save(result)
            _uiState.update { it.copy(savedToHistory = true) }
        }
    }

    fun clearResult() {
        _uiState.update { TranslateUiState() }
    }

    fun clearError() {
        _uiState.update { it.copy(errorMessage = null) }
    }

    class Factory(
        private val translationRepository: TranslationRepository,
        private val historyRepository: HistoryRepository,
        private val settingsRepository: SettingsRepository,
        private val tts: TextToSpeechManager
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return TranslateViewModel(
                translationRepository,
                historyRepository,
                settingsRepository,
                tts
            ) as T
        }
    }
}
