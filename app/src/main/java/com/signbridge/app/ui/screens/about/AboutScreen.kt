package com.signbridge.app.ui.screens.about

import androidx.compose.foundation.background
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
import androidx.compose.ui.unit.dp
import com.signbridge.app.BuildConfig
import com.signbridge.app.data.remote.ApiConfig
import com.signbridge.app.ui.components.AppCard

@Composable
fun AboutScreen() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("SignBridge", style = MaterialTheme.typography.headlineLarge)
        Text(
            "Bridging Communication Through Signs.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.8f)
        )

        AppCard {
            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "SignBridge is an academic mobile application prototype exploring the use of AI-powered translation technology to support communication involving Malaysian Sign Language.",
                    style = MaterialTheme.typography.bodyLarge
                )
                Spacer(Modifier.height(4.dp))
                AboutLine("Project purpose", "Bridge communication between BIM users and non-signers via an external translation service.")
                AboutLine(
                    "Technology used",
                    "Kotlin, Jetpack Compose, Material 3, MVVM, CameraX, Retrofit, OkHttp, Room, DataStore, Text-to-Speech"
                )
                AboutLine(
                    "API provider",
                    if (ApiConfig.useMockTranslation) {
                        "Not connected yet (development mock mode)."
                    } else if (ApiConfig.isConfigured()) {
                        "Configured via local.properties (provider name TBD)."
                    } else {
                        "Not configured."
                    }
                )
                AboutLine("Version", BuildConfig.VERSION_NAME)
            }
        }

        AppCard {
            Column(modifier = Modifier.padding(18.dp)) {
                Text("Academic project disclaimer", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(8.dp))
                Text(
                    "SignBridge is an academic prototype. Recognition and translation results depend on the capabilities and limitations of the external translation service. The application does not replace professional sign language interpreters.",
                    style = MaterialTheme.typography.bodyLarge
                )
            }
        }
    }
}

@Composable
private fun AboutLine(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
        Text(value, style = MaterialTheme.typography.bodyMedium)
    }
}
