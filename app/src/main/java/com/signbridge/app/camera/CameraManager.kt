package com.signbridge.app.camera

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.core.content.ContextCompat
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executor
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.coroutines.suspendCoroutine

/**
 * Captures a single JPEG frame on demand (not continuous streaming to the API).
 */
class CameraManager {

    suspend fun captureJpeg(
        imageCapture: ImageCapture,
        context: Context,
        maxDimension: Int = 1280,
        quality: Int = 85
    ): ByteArray = suspendCoroutine { cont ->
        val executor: Executor = ContextCompat.getMainExecutor(context)
        imageCapture.takePicture(
            executor,
            object : ImageCapture.OnImageCapturedCallback() {
                override fun onCaptureSuccess(image: ImageProxy) {
                    try {
                        val jpeg = imageProxyToJpeg(image, maxDimension, quality)
                        image.close()
                        cont.resume(jpeg)
                    } catch (t: Throwable) {
                        image.close()
                        cont.resumeWithException(t)
                    }
                }

                override fun onError(exception: ImageCaptureException) {
                    cont.resumeWithException(exception)
                }
            }
        )
    }

    private fun imageProxyToJpeg(image: ImageProxy, maxDimension: Int, quality: Int): ByteArray {
        val bitmap = image.toBitmap().rotate(image.imageInfo.rotationDegrees.toFloat())
        val scaled = scaleDown(bitmap, maxDimension)
        val stream = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, quality, stream)
        if (scaled !== bitmap) {
            scaled.recycle()
        }
        bitmap.recycle()
        return stream.toByteArray()
    }

    private fun scaleDown(source: Bitmap, maxDimension: Int): Bitmap {
        val maxSide = maxOf(source.width, source.height)
        if (maxSide <= maxDimension) return source
        val scale = maxDimension.toFloat() / maxSide
        val w = (source.width * scale).toInt().coerceAtLeast(1)
        val h = (source.height * scale).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(source, w, h, true)
    }

    private fun Bitmap.rotate(degrees: Float): Bitmap {
        if (degrees == 0f) return this
        val matrix = Matrix().apply { postRotate(degrees) }
        return Bitmap.createBitmap(this, 0, 0, width, height, matrix, true)
    }
}
