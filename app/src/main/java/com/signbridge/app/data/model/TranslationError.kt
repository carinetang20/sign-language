package com.signbridge.app.data.model

/**
 * User-facing translation / network errors.
 * Never expose raw JSON or API keys to the UI.
 */
sealed class TranslationError(open val userMessage: String) : Exception(userMessage) {
    data class NoInternet(
        override val userMessage: String =
            "No internet connection. Please check your connection and try again."
    ) : TranslationError(userMessage)

    data class Timeout(
        override val userMessage: String =
            "The request timed out. Please try again."
    ) : TranslationError(userMessage)

    data class Unauthorized(
        override val userMessage: String =
            "Your API key may be invalid."
    ) : TranslationError(userMessage)

    data class Forbidden(
        override val userMessage: String =
            "Access to the translation service was denied."
    ) : TranslationError(userMessage)

    data class NotFound(
        override val userMessage: String =
            "Translation service endpoint was not found."
    ) : TranslationError(userMessage)

    data class BadRequest(
        override val userMessage: String =
            "Please position the sign clearly inside the camera frame."
    ) : TranslationError(userMessage)

    data class RateLimited(
        override val userMessage: String =
            "Too many requests. Please wait a moment and try again."
    ) : TranslationError(userMessage)

    data class ServerError(
        override val userMessage: String =
            "Translation service is temporarily unavailable."
    ) : TranslationError(userMessage)

    data class InvalidResponse(
        override val userMessage: String =
            "Received an invalid response from the translation service."
    ) : TranslationError(userMessage)

    data class EmptyTranslation(
        override val userMessage: String =
            "Sign could not be recognized. Please try again."
    ) : TranslationError(userMessage)

    data class UnsupportedSign(
        override val userMessage: String =
            "This sign is not supported yet. Please try a supported sign."
    ) : TranslationError(userMessage)

    data class InvalidImage(
        override val userMessage: String =
            "Please position the sign clearly inside the camera frame."
    ) : TranslationError(userMessage)

    data class NotConfigured(
        override val userMessage: String =
            "Translation service is not configured yet."
    ) : TranslationError(userMessage)

    data class Unavailable(
        override val userMessage: String =
            "Unable to connect to translation service."
    ) : TranslationError(userMessage)

    data class Unknown(
        override val userMessage: String =
            "Something went wrong. Please try again."
    ) : TranslationError(userMessage)
}
