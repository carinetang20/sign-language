package com.signbridge.app.data.repository

import com.signbridge.app.data.model.TranslationInput
import com.signbridge.app.data.model.TranslationResult

/**
 * Provider-independent translation contract.
 * UI / ViewModels depend only on this interface.
 */
interface TranslationRepository {
    suspend fun translateSign(input: TranslationInput): Result<TranslationResult>

    /**
     * Optional connectivity probe for Settings.
     * Returns success only when a real provider check is implemented.
     */
    suspend fun testConnection(): Result<Unit>
}
