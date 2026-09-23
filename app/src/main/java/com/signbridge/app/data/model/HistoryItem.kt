package com.signbridge.app.data.model

data class HistoryItem(
    val id: Long = 0L,
    val detectedSign: String,
    val translatedText: String,
    val confidence: Float?,
    val timestamp: Long
)
