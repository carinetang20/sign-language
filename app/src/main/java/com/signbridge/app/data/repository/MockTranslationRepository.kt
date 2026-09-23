package com.signbridge.app.data.repository

import com.signbridge.app.data.catalog.SignCatalog
import com.signbridge.app.data.model.TranslationError
import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.model.TranslationResult
import kotlinx.coroutines.delay

/**
 * DEVELOPMENT MOCK ONLY
 *
 * Returns a canned HELLO result so UI / navigation can be tested without a
 * real translation provider. Replace with [TranslationRepositoryImpl] when
 * API documentation is available (see AppContainer).
 *
 * Do not present mock results as real BIM recognition.
 */
class MockTranslationRepository : TranslationRepository {

    override suspend fun translateSign(input: TranslationInput): Result<TranslationResult> {
        if (input.imageBytes.isEmpty()) {
            return Result.failure(TranslationError.InvalidImage())
        }

        // Simulate network latency for loading-state UI.
        delay(900)

        val sample = SignCatalog.findById("HELLO")
        return Result.success(
            TranslationResult(
                detectedSign = sample?.name ?: "HELLO",
                translatedText = sample?.englishMeaning?.substringBefore("/")?.trim() ?: "Hello",
                confidence = 0.94f,
                timestamp = System.currentTimeMillis()
            )
        )
    }

    override suspend fun testConnection(): Result<Unit> {
        delay(400)
        return Result.success(Unit)
    }
}
