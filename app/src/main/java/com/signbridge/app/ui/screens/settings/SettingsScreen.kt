package com.signbridge.app.ui.screens.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.signbridge.app.data.local.HistoryRepository
import com.signbridge.app.data.local.SettingsRepository
import com.signbridge.app.data.remote.ApiConfig
import com.signbridge.app.data.repository.TranslationRepository
import com.signbridge.app.ui.components.AppCard
import com.signbridge.app.ui.components.SecondaryButton
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class SettingsViewModel(
    private val settingsRepository: SettingsRepository,
    private val historyRepository: HistoryRepository,
    private val translationRepository: TranslationRepository
) : ViewModel() {
    val darkMode = settingsRepository.darkMode
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)
    val ttsEnabled = settingsRepository.textToSpeechEnabled
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), true)

    fun setDarkMode(enabled: Boolean) {
        viewModelScope.launch { settingsRepository.setDarkMode(enabled) }
    }

    fun setTts(enabled: Boolean) {
        viewModelScope.launch { settingsRepository.setTextToSpeechEnabled(enabled) }
    }

    fun clearHistory() {
        viewModelScope.launch { historyRepository.clearAll() }
    }

    fun resetOnboarding() {
        viewModelScope.launch { settingsRepository.setOnboardingComplete(false) }
    }

    suspend fun testConnection(): Result<Unit> = translationRepository.testConnection()

    class Factory(
        private val settingsRepository: SettingsRepository,
        private val historyRepository: HistoryRepository,
        private val translationRepository: TranslationRepository
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            SettingsViewModel(settingsRepository, historyRepository, translationRepository) as T
    }
}

@Composable
fun SettingsScreen(
    viewModel: SettingsViewModel,
    onAbout: () -> Unit,
    onPrivacy: () -> Unit,
    onOnboardingReset: () -> Unit
) {
    val darkMode by viewModel.darkMode.collectAsStateWithLifecycle()
    val tts by viewModel.ttsEnabled.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    var testing by remember { mutableStateOf(false) }
    var testMessage by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Settings", style = MaterialTheme.typography.headlineMedium)

        SettingToggle(
            title = "Dark Mode",
            checked = darkMode,
            onCheckedChange = viewModel::setDarkMode
        )
        SettingToggle(
            title = "Text-to-Speech",
            checked = tts,
            onCheckedChange = viewModel::setTts
        )

        AppCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("API Connection Status", style = MaterialTheme.typography.titleLarge)
                Text(
                    ApiConfig.connectionStatusLabel(),
                    style = MaterialTheme.typography.bodyLarge
                )
                Spacer(Modifier.height(4.dp))
                if (testing) {
                    CircularProgressIndicator()
                    Text("Loading…", style = MaterialTheme.typography.bodyMedium)
                } else {
                    SecondaryButton(
                        text = "Test Connection",
                        onClick = {
                            testing = true
                            testMessage = null
                            scope.launch {
                                val result = viewModel.testConnection()
                                testMessage = if (result.isSuccess) {
                                    "Translation service is connected."
                                } else {
                                    "Unable to connect to translation service."
                                }
                                testing = false
                            }
                        }
                    )
                }
                testMessage?.let {
                    Text(it, style = MaterialTheme.typography.bodyMedium)
                }
                Text(
                    "The API key is never shown here.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f)
                )
            }
        }

        SecondaryButton(text = "Clear History", onClick = viewModel::clearHistory)
        SecondaryButton(
            text = "Replay Onboarding",
            onClick = {
                viewModel.resetOnboarding()
                onOnboardingReset()
            }
        )
        SecondaryButton(text = "About", onClick = onAbout)
        SecondaryButton(text = "Privacy", onClick = onPrivacy)
    }
}

@Composable
private fun SettingToggle(
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    AppCard {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(title, style = MaterialTheme.typography.titleLarge)
            Switch(
                checked = checked,
                onCheckedChange = onCheckedChange
            )
        }
    }
}
