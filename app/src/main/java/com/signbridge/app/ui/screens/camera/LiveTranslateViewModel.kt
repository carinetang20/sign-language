package com.signbridge.app.ui.screens.camera

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.signbridge.app.data.live.LiveMatchClient
import com.signbridge.app.data.live.LiveMatchEvent
import com.signbridge.app.data.live.SentenceBuilder
import com.signbridge.app.data.local.HistoryRepository
import com.signbridge.app.data.local.SettingsRepository
import com.signbridge.app.data.model.TranslationResult
import com.signbridge.app.tts.TextToSpeechManager
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class LiveConnection { Stopped, Connecting, Live, Reconnecting }

data class LiveUiState(
    val connection: LiveConnection = LiveConnection.Stopped,
    val hint: String = LiveTranslateViewModel.HINT_IDLE,
    val signLabels: List<String> = emptyList(),
    val sentence: String = "",
    val lastConfidence: Float? = null,
    val errorMessage: String? = null,
    val savedToHistory: Boolean = false
)

/**
 * Live translation: frames go to the server's landmark matcher (see
 * [LiveMatchClient]) and the signs it commits to are composed into a sentence.
 */
class LiveTranslateViewModel(
    private val client: LiveMatchClient,
    private val historyRepository: HistoryRepository,
    private val settingsRepository: SettingsRepository,
    private val tts: TextToSpeechManager,
    private val unavailableReason: () -> String?,
    private val clock: () -> Long = System::currentTimeMillis,
    private val language: String = "en",
    private val reconnectDelayMs: Long = 1500L
) : ViewModel() {

    private val _uiState = MutableStateFlow(LiveUiState())
    val uiState: StateFlow<LiveUiState> = _uiState.asStateFlow()

    val liveClient: LiveMatchClient
        get() = client

    private val sentenceBuilder = SentenceBuilder()
    private var reconnectJob: Job? = null
    private var reconnectAttempts = 0
    private var wanted = false

    init {
        viewModelScope.launch {
            client.events.collect { event -> onEvent(event) }
        }
    }

    fun start() {
        if (wanted) return
        val reason = unavailableReason()
        if (reason != null) {
            _uiState.update { it.copy(errorMessage = reason) }
            return
        }
        wanted = true
        reconnectAttempts = 0
        sentenceBuilder.reset()
        _uiState.value = LiveUiState(connection = LiveConnection.Connecting, hint = HINT_CONNECTING)
        client.connect()
    }

    fun stop() {
        wanted = false
        reconnectJob?.cancel()
        client.close()
        _uiState.update { it.copy(connection = LiveConnection.Stopped, hint = HINT_IDLE) }
    }

    fun clearSentence() {
        sentenceBuilder.reset()
        if (wanted) client.reset()
        _uiState.update {
            it.copy(
                signLabels = emptyList(),
                sentence = "",
                lastConfidence = null,
                savedToHistory = false
            )
        }
    }

    fun clearError() {
        _uiState.update { it.copy(errorMessage = null) }
    }

    fun speakSentence() {
        val text = _uiState.value.sentence
        if (text.isEmpty()) return
        viewModelScope.launch {
            if (settingsRepository.textToSpeechEnabled.first()) {
                tts.speak(text)
            }
        }
    }

    fun saveSentence() {
        val state = _uiState.value
        if (state.sentence.isEmpty()) return
        viewModelScope.launch {
            historyRepository.save(
                TranslationResult(
                    detectedSign = state.signLabels.joinToString(" "),
                    translatedText = state.sentence,
                    confidence = state.lastConfidence
                )
            )
            _uiState.update { it.copy(savedToHistory = true) }
        }
    }

    private fun onEvent(event: LiveMatchEvent) {
        if (!wanted) return
        when (event) {
            is LiveMatchEvent.Ready -> {
                reconnectAttempts = 0
                _uiState.update {
                    it.copy(connection = LiveConnection.Live, hint = HINT_SHOW_HANDS, errorMessage = null)
                }
            }
            is LiveMatchEvent.Watching -> _uiState.update {
                if (it.connection != LiveConnection.Live) it
                else it.copy(hint = if (event.noHands) HINT_SHOW_HANDS else HINT_WATCHING)
            }
            is LiveMatchEvent.Committed -> onCommitted(event)
            is LiveMatchEvent.ServerError -> {
                wanted = false
                client.close()
                _uiState.update {
                    it.copy(
                        connection = LiveConnection.Stopped,
                        hint = HINT_IDLE,
                        errorMessage = event.message
                    )
                }
            }
            is LiveMatchEvent.Disconnected -> onDisconnected(event.message)
        }
    }

    private fun onCommitted(event: LiveMatchEvent.Committed) {
        if (!sentenceBuilder.add(event.signId, clock())) return
        _uiState.update {
            it.copy(
                signLabels = sentenceBuilder.labels(language),
                sentence = sentenceBuilder.sentence(language),
                lastConfidence = event.confidence,
                hint = HINT_RECOGNISED,
                savedToHistory = false
            )
        }
    }

    private fun onDisconnected(message: String?) {
        reconnectAttempts += 1
        if (reconnectAttempts > MAX_RECONNECTS) {
            wanted = false
            _uiState.update {
                it.copy(
                    connection = LiveConnection.Stopped,
                    hint = HINT_IDLE,
                    errorMessage = message ?: "Lost the connection to the translation server."
                )
            }
            return
        }
        _uiState.update { it.copy(connection = LiveConnection.Reconnecting, hint = HINT_RECONNECTING) }
        reconnectJob?.cancel()
        reconnectJob = viewModelScope.launch {
            delay(reconnectDelayMs)
            if (wanted) client.connect()
        }
    }

    override fun onCleared() {
        wanted = false
        reconnectJob?.cancel()
        client.close()
    }

    class Factory(
        private val client: LiveMatchClient,
        private val historyRepository: HistoryRepository,
        private val settingsRepository: SettingsRepository,
        private val tts: TextToSpeechManager,
        private val unavailableReason: () -> String?
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return LiveTranslateViewModel(
                client,
                historyRepository,
                settingsRepository,
                tts,
                unavailableReason
            ) as T
        }
    }

    companion object {
        const val MAX_RECONNECTS = 5
        const val HINT_IDLE = "Press Start, then sign in front of the camera."
        const val HINT_CONNECTING = "Connecting to the translation server…"
        const val HINT_RECONNECTING = "Connection lost. Reconnecting…"
        const val HINT_SHOW_HANDS = "Show both hands and your shoulders, then sign."
        const val HINT_WATCHING = "Watching… finish the sign and keep your hands and shoulders in view."
        const val HINT_RECOGNISED = "Sign recognised."
    }
}
