package com.signbridge.app.data.local

import com.signbridge.app.data.model.HistoryItem
import com.signbridge.app.data.model.TranslationResult
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class HistoryRepository(private val dao: HistoryDao) {

    fun observeHistory(): Flow<List<HistoryItem>> =
        dao.observeAll().map { list -> list.map { it.toModel() } }

    suspend fun getById(id: Long): HistoryItem? = dao.getById(id)?.toModel()

    suspend fun save(result: TranslationResult): Long =
        dao.insert(
            HistoryEntity(
                detectedSign = result.detectedSign,
                translatedText = result.translatedText,
                confidence = result.confidence,
                timestamp = result.timestamp
            )
        )

    suspend fun delete(id: Long) = dao.deleteById(id)

    suspend fun clearAll() = dao.clearAll()
}

private fun HistoryEntity.toModel() = HistoryItem(
    id = id,
    detectedSign = detectedSign,
    translatedText = translatedText,
    confidence = confidence,
    timestamp = timestamp
)
