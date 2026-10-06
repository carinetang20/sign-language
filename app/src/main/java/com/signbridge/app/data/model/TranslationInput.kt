package com.signbridge.app.data.model

/**
 * Input for a single-photo translation request. Image bytes are captured by
 * CameraX; [language] is the output language code the server translates into.
 */
data class TranslationInput(
    val imageBytes: ByteArray,
    val mimeType: String = "image/jpeg",
    val capturedAt: Long = System.currentTimeMillis(),
    val language: String = "en"
) {
    override fun equals(other: Any?): Boolean {
        if (this === other) return true
        if (javaClass != other?.javaClass) return false
        other as TranslationInput
        return imageBytes.contentEquals(other.imageBytes) &&
            mimeType == other.mimeType &&
            capturedAt == other.capturedAt &&
            language == other.language
    }

    override fun hashCode(): Int {
        var result = imageBytes.contentHashCode()
        result = 31 * result + mimeType.hashCode()
        result = 31 * result + capturedAt.hashCode()
        result = 31 * result + language.hashCode()
        return result
    }
}
