package com.signbridge.app.ui.screens.privacy

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.signbridge.app.ui.components.AppCard

@Composable
fun PrivacyScreen() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Privacy", style = MaterialTheme.typography.headlineMedium)

        AppCard {
            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    "Camera access is used only when you open the Translate feature and grant permission.",
                    style = MaterialTheme.typography.bodyLarge
                )
                Text(
                    "When you tap Translate Sign, a captured image may be sent to the configured external translation API so the service can perform recognition/translation. Images are not uploaded anywhere else by SignBridge.",
                    style = MaterialTheme.typography.bodyLarge
                )
                Text(
                    "SignBridge does not store camera images permanently on the device unless a future requirement explicitly asks for that. Translation history stores text results only (detected sign, translation, optional confidence, date/time).",
                    style = MaterialTheme.typography.bodyLarge
                )
                Text(
                    "SignBridge does not collect unnecessary personal information. API keys are stored in local build configuration and are never displayed in the UI.",
                    style = MaterialTheme.typography.bodyLarge
                )
                Text(
                    "Note: API keys embedded in a mobile app can potentially be extracted from a compiled APK. If your provider requires a secret server-side key, a backend proxy can be added later without redesigning the UI.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.75f)
                )
            }
        }
    }
}
