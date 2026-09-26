package com.signbridge.app.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "translation_history")
data class HistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val detectedSign: String,
    val translatedText: String,
    val confidence: Float?,
    val timestamp: Long
)
