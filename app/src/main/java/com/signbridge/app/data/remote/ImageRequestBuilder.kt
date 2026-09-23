package com.signbridge.app.data.remote

import com.signbridge.app.data.model.TranslationInput

/**
 * Isolates provider-specific image packaging (Base64, multipart, raw bytes, etc.).
 *
 * Do not assume the API format until documentation is available.
 */
interface ImageRequestBuilder {
    /**
     * TODO: Replace preparation steps according to provider documentation
     * (resize, compress, Base64, multipart, etc.).
     */
    fun prepare(input: TranslationInput): PreparedImageRequest
}

data class PreparedImageRequest(
    val bytes: ByteArray,
    val mimeType: String,
    val fileName: String = "sign_capture.jpg"
) {
    override fun equals(other: Any?): Boolean {
        if (this === other) return true
        if (javaClass != other?.javaClass) return false
        other as PreparedImageRequest
        return bytes.contentEquals(other.bytes) &&
            mimeType == other.mimeType &&
            fileName == other.fileName
    }

    override fun hashCode(): Int {
        var result = bytes.contentHashCode()
        result = 31 * result + mimeType.hashCode()
        result = 31 * result + fileName.hashCode()
        return result
    }
}

/**
 * Default builder: passes through JPEG bytes without inventing encoding.
 * Swap/extend when the provider specifies Base64 or multipart requirements.
 */
class DefaultImageRequestBuilder : ImageRequestBuilder {
    override fun prepare(input: TranslationInput): PreparedImageRequest {
        // TODO: Resize / compress / encode according to provider documentation.
        return PreparedImageRequest(
            bytes = input.imageBytes,
            mimeType = input.mimeType
        )
    }
}
