package com.signbridge.app.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "signbridge_settings")

class SettingsRepository(private val context: Context) {

    private object Keys {
        val onboardingComplete = booleanPreferencesKey("onboarding_complete")
        val darkMode = booleanPreferencesKey("dark_mode")
        val textToSpeech = booleanPreferencesKey("text_to_speech")
    }

    val onboardingComplete: Flow<Boolean> =
        context.dataStore.data.map { it[Keys.onboardingComplete] ?: false }

    val darkMode: Flow<Boolean> =
        context.dataStore.data.map { it[Keys.darkMode] ?: false }

    val textToSpeechEnabled: Flow<Boolean> =
        context.dataStore.data.map { it[Keys.textToSpeech] ?: true }

    suspend fun setOnboardingComplete(complete: Boolean) {
        context.dataStore.edit { it[Keys.onboardingComplete] = complete }
    }

    suspend fun setDarkMode(enabled: Boolean) {
        context.dataStore.edit { it[Keys.darkMode] = enabled }
    }

    suspend fun setTextToSpeechEnabled(enabled: Boolean) {
        context.dataStore.edit { it[Keys.textToSpeech] = enabled }
    }
}
