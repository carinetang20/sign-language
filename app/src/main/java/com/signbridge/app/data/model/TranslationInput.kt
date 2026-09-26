package com.signbridge.app.data.model

/**
 * Provider-agnostic input for a translation request.
 * Image bytes are captured by CameraX; encoding (Base64 / multipart / raw)
 * is handled later by ImageRequestBuilder once API docs are available.
 */
data class TranslationInput(
    val imageBytes: ByteArray,
    val mimeType: String = "image/jpeg",
    val capturedAt: Long = System.currentTimeMillis()
) {
    override fun equals(other: Any?): Boolean {
        if (this === other) return true
        if (javaClass != other?.javaClass) return false
        other as TranslationInput
        return imageBytes.contentEquals(other.imageBytes) &&
            mimeType == other.mimeType &&
            capturedAt == other.capturedAt
    }

    override fun hashCode(): Int {
        var result = imageBytes.contentHashCode()
        result = 31 * result + mimeType.hashCode()
        result = 31 * result + capturedAt.hashCode()
        return result
    }
}
