package com.signbridge.app.ui.screens.home

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.BackHand
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.signbridge.app.ui.components.AppCard
import com.signbridge.app.ui.components.PrimaryButton

@Composable
fun HomeScreen(
    onStartTranslating: () -> Unit,
    onLearn: () -> Unit,
    onSupportedSigns: () -> Unit,
    onHistory: () -> Unit,
    onSettings: () -> Unit,
    onAbout: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Welcome to SignBridge 👋",
            style = MaterialTheme.typography.headlineLarge,
            color = MaterialTheme.colorScheme.onBackground
        )
        Text(
            text = "Bridging Communication Through Signs.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.75f)
        )

        AppCard {
            Column(modifier = Modifier.padding(20.dp)) {
                Text(
                    text = "Translate a Sign",
                    style = MaterialTheme.typography.titleLarge
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "Use your camera and our translation service to understand supported signs.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.8f)
                )
                Spacer(Modifier.height(16.dp))
                PrimaryButton(
                    text = "Start Translating",
                    onClick = onStartTranslating,
                    contentDescription = "Start translating a sign with the camera"
                )
            }
        }

        HomeLinkCard("Learn BIM", "Browse signs and meanings", Icons.Outlined.MenuBook, onLearn)
        HomeLinkCard("Supported Signs", "Placeholder list pending API docs", Icons.Outlined.BackHand, onSupportedSigns)
        HomeLinkCard("Translation History", "Review past translations", Icons.Outlined.History, onHistory)
        HomeLinkCard("Settings", "Preferences and service status", Icons.Outlined.Settings, onSettings)
        HomeLinkCard("About", "Project information", Icons.Outlined.Info, onAbout)
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
private fun HomeLinkCard(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit
) {
    AppCard(onClick = onClick) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Text(title, style = MaterialTheme.typography.titleLarge)
            Text(
                subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
            )
        }
    }
}
