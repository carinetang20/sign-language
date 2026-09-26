package com.signbridge.app.data.remote

import com.signbridge.app.data.model.TranslationError
import retrofit2.HttpException
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

object ApiErrorMapper {

    fun map(throwable: Throwable): TranslationError = when (throwable) {
        is TranslationError -> throwable
        is UnknownHostException -> TranslationError.NoInternet()
        is SocketTimeoutException -> TranslationError.Timeout()
        is HttpException -> mapHttp(throwable.code())
        is IOException -> TranslationError.Unavailable()
        else -> TranslationError.Unknown()
    }

    fun mapHttp(code: Int): TranslationError = when (code) {
        400 -> TranslationError.BadRequest()
        401 -> TranslationError.Unauthorized()
        403 -> TranslationError.Forbidden()
        404 -> TranslationError.NotFound()
        429 -> TranslationError.RateLimited()
        in 500..599 -> TranslationError.ServerError()
        else -> TranslationError.Unknown()
    }

    fun userMessage(throwable: Throwable): String = map(throwable).userMessage
}
