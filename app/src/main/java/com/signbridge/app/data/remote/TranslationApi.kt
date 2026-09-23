package com.signbridge.app.data.remote

import okhttp3.MultipartBody
import okhttp3.RequestBody
import retrofit2.http.Body
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part

/**
 * Retrofit service for the third-party translation API.
 *
 * TODO: Replace endpoint path, HTTP method, and parts/body with the
 * provider's documented contract. Do not invent a working endpoint.
 */
interface TranslationApi {

    /**
     * JSON-style placeholder. Use only after documenting the real request shape.
     *
     * TODO: Replace with actual API endpoint.
     */
    @POST("TODO_REPLACE_ENDPOINT")
    suspend fun translateSign(
        @Body request: TranslationRequest
    ): TranslationResponse

    /**
     * Multipart placeholder if the provider requires file upload.
     *
     * TODO: Replace with actual multipart endpoint and part names.
     */
    @Multipart
    @POST("TODO_REPLACE_ENDPOINT")
    suspend fun translateSignMultipart(
        @Part image: MultipartBody.Part,
        @Part("metadata") metadata: RequestBody
    ): TranslationResponse
}
