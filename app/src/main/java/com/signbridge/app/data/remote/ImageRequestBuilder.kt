package com.signbridge.app.data.remote

import com.signbridge.app.data.model.TranslationInput

/** Packages a captured frame for upload. */
interface ImageRequestBuilder {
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
 * The camera layer already scales and JPEG-encodes the frame, so the bytes are
 * uploaded as they are.
 */
class DefaultImageRequestBuilder : ImageRequestBuilder {
    override fun prepare(input: TranslationInput): PreparedImageRequest =
        PreparedImageRequest(bytes = input.imageBytes, mimeType = input.mimeType)
}
