package com.signbridge.app.data.remote

import okhttp3.MultipartBody
import retrofit2.http.GET
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part

/**
 * Retrofit service for the 2Sign server (server.py in this repository).
 */
interface TranslationApi {

    /**
     * Single-photo recognition. Needs a Roboflow model configured on the server
     * (or the server's demo mode); the landmark matcher is only used by the live
     * socket, which needs a stream of frames rather than one photo.
     */
    @Multipart
    @POST("api/recognize")
    suspend fun recognize(
        @Part image: MultipartBody.Part,
        @Part language: MultipartBody.Part
    ): TranslationResponse

    @GET("api/health")
    suspend fun health(): HealthResponse
}
