package com.signbridge.app.camera

import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.signbridge.app.data.live.LiveMatchClient

/**
 * Feeds camera frames to [LiveMatchClient]. Frames are only converted when the
 * client is ready for one, so the camera can run faster than the server replies
 * without wasting work.
 */
class LiveFrameAnalyzer(
    private val client: LiveMatchClient,
    private val cameraManager: CameraManager
) : ImageAnalysis.Analyzer {

    override fun analyze(image: ImageProxy) {
        try {
            if (client.isReadyForFrame()) {
                val capturedAt = client.now()
                client.sendFrame(cameraManager.analysisFrameToJpeg(image), capturedAt)
            }
        } catch (_: Exception) {
            // A frame that cannot be encoded is simply skipped.
        } finally {
            image.close()
        }
    }
}
