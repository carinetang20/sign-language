package com.signbridge.app.ui.screens.result

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.signbridge.app.data.model.TranslationResult
import com.signbridge.app.ui.components.AppCard
import com.signbridge.app.ui.components.PrimaryButton
import com.signbridge.app.ui.components.SecondaryButton
import kotlin.math.roundToInt

@Composable
fun ResultScreen(
    result: TranslationResult,
    savedToHistory: Boolean,
    onSpeak: () -> Unit,
    onAgain: () -> Unit,
    onSave: () -> Unit,
    onViewHistory: () -> Unit = {}
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp)
            .semantics { contentDescription = "Translation result" },
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Translation Result", style = MaterialTheme.typography.headlineMedium)

        if (result.isDemo) {
            Text(
                text = "Demo mode: this is a sample result from the server, not a real recognition.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error
            )
        }

        AppCard {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                LabeledValue("Detected Sign", result.detectedSign)
                LabeledValue("Translation", result.translatedText)
                val confidenceText = result.confidence?.let { value ->
                    "${(value.coerceIn(0f, 1f) * 100f).roundToInt()}%"
                }
                if (confidenceText != null) {
                    LabeledValue("Confidence", confidenceText)
                } else {
                    Text(
                        text = "Confidence: Not provided",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
                    )
                }
            }
        }

        PrimaryButton(
            text = "🔊 Speak",
            onClick = onSpeak,
            contentDescription = "Speak the translated text aloud"
        )
        SecondaryButton(text = "Again", onClick = onAgain)
        PrimaryButton(
            text = if (savedToHistory) "Saved" else "Save",
            onClick = onSave,
            enabled = !savedToHistory,
            contentDescription = "Save translation to history"
        )
        if (savedToHistory) {
            SecondaryButton(text = "View History", onClick = onViewHistory)
        }
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
private fun LabeledValue(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.primary
        )
        Text(text = value, style = MaterialTheme.typography.headlineMedium)
    }
}
