package com.signbridge.app.ui.screens.history

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.signbridge.app.data.local.HistoryRepository
import com.signbridge.app.data.model.HistoryItem
import com.signbridge.app.ui.components.AppCard
import com.signbridge.app.ui.components.SecondaryButton
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

class HistoryViewModel(
    private val historyRepository: HistoryRepository
) : ViewModel() {
    val items: StateFlow<List<HistoryItem>> = historyRepository.observeHistory()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    fun delete(id: Long) {
        viewModelScope.launch { historyRepository.delete(id) }
    }

    fun clearAll() {
        viewModelScope.launch { historyRepository.clearAll() }
    }

    class Factory(private val historyRepository: HistoryRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            HistoryViewModel(historyRepository) as T
    }
}

@Composable
fun HistoryScreen(
    viewModel: HistoryViewModel,
    onOpenDetail: (Long) -> Unit
) {
    val items by viewModel.items.collectAsStateWithLifecycle()
    var showClearDialog by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(20.dp)
    ) {
        Text("Translation History", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text(
            "Saved translations are stored on this device. Camera images are not saved.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.75f)
        )
        Spacer(Modifier.height(12.dp))
        if (items.isNotEmpty()) {
            SecondaryButton(text = "Clear all", onClick = { showClearDialog = true })
            Spacer(Modifier.height(12.dp))
        }

        if (items.isEmpty()) {
            Text(
                "No translations saved yet.",
                style = MaterialTheme.typography.bodyLarge,
                modifier = Modifier.padding(top = 24.dp)
            )
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 24.dp)
            ) {
                items(items, key = { it.id }) { item ->
                    HistoryRow(
                        item = item,
                        onClick = { onOpenDetail(item.id) },
                        onDelete = { viewModel.delete(item.id) }
                    )
                }
            }
        }
    }

    if (showClearDialog) {
        AlertDialog(
            onDismissRequest = { showClearDialog = false },
            title = { Text("Clear history?") },
            text = { Text("This removes all saved translations from this device.") },
            confirmButton = {
                TextButton(onClick = {
                    viewModel.clearAll()
                    showClearDialog = false
                }) { Text("Clear all") }
            },
            dismissButton = {
                TextButton(onClick = { showClearDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
fun HistoryDetailScreen(
    item: HistoryItem?,
    onBack: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("History detail", style = MaterialTheme.typography.headlineMedium)
        if (item == null) {
            Text("Item not found.", style = MaterialTheme.typography.bodyLarge)
        } else {
            AppCard {
                Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(item.detectedSign, style = MaterialTheme.typography.headlineMedium)
                    Text(item.translatedText, style = MaterialTheme.typography.titleLarge)
                    Text(formatDateTime(item.timestamp), style = MaterialTheme.typography.bodyMedium)
                    Text(
                        item.confidence?.let { "Confidence: ${(it.coerceIn(0f, 1f) * 100).roundToInt()}%" }
                            ?: "Confidence: Not provided",
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }
        }
        SecondaryButton(text = "Back", onClick = onBack)
    }
}

@Composable
private fun HistoryRow(
    item: HistoryItem,
    onClick: () -> Unit,
    onDelete: () -> Unit
) {
    AppCard(onClick = onClick) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(item.detectedSign, style = MaterialTheme.typography.titleLarge)
                Text(item.translatedText, style = MaterialTheme.typography.bodyLarge)
                Text(
                    formatDateTime(item.timestamp),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.65f)
                )
            }
            IconButton(onClick = onDelete) {
                Icon(Icons.Outlined.Delete, contentDescription = "Delete history item")
            }
        }
    }
}

fun formatDateTime(timestamp: Long): String {
    val formatter = SimpleDateFormat("d MMMM yyyy\nh:mm a", Locale.getDefault())
    return formatter.format(Date(timestamp))
}
