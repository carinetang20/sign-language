package com.signbridge.app.ui.screens.camera

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.Preview
import androidx.camera.core.UseCase
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.signbridge.app.camera.CameraManager
import com.signbridge.app.camera.LiveFrameAnalyzer
import com.signbridge.app.ui.components.AppCard
import com.signbridge.app.ui.components.PrimaryButton
import com.signbridge.app.ui.components.SecondaryButton
import com.signbridge.app.ui.screens.result.ResultScreen
import com.signbridge.app.ui.theme.SignBridgeGreen
import kotlinx.coroutines.launch
import java.util.concurrent.Executors
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine
import kotlin.math.roundToInt

@Composable
fun CameraScreen(
    viewModel: TranslateViewModel,
    liveViewModel: LiveTranslateViewModel,
    onOpenHistory: () -> Unit = {}
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val liveState by liveViewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val cameraManager = remember { CameraManager() }
    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }

    var hasPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    var permissionDenied by remember { mutableStateOf(false) }
    var captureError by remember { mutableStateOf<String?>(null) }
    var imageCapture by remember { mutableStateOf<ImageCapture?>(null) }
    var imageAnalysis by remember { mutableStateOf<ImageAnalysis?>(null) }
    var previewView by remember { mutableStateOf<PreviewView?>(null) }
    var liveMode by remember { mutableStateOf(false) }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasPermission = granted
        permissionDenied = !granted
    }

    LaunchedEffect(Unit) {
        if (!hasPermission) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_STOP) liveViewModel.stop()
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            liveViewModel.stop()
            imageAnalysis?.clearAnalyzer()
            analysisExecutor.shutdown()
        }
    }

    LaunchedEffect(hasPermission, previewView, liveMode) {
        val view = previewView ?: return@LaunchedEffect
        if (!hasPermission) return@LaunchedEffect

        val cameraProvider = suspendCoroutine<ProcessCameraProvider> { cont ->
            val future = ProcessCameraProvider.getInstance(context)
            future.addListener(
                { cont.resume(future.get()) },
                ContextCompat.getMainExecutor(context)
            )
        }

        val preview = Preview.Builder().build().also {
            it.surfaceProvider = view.surfaceProvider
        }
        val capture = if (liveMode) {
            null
        } else {
            ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                .build()
        }
        val analysis = if (liveMode) {
            ImageAnalysis.Builder()
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build()
                .also {
                    it.setAnalyzer(
                        analysisExecutor,
                        LiveFrameAnalyzer(liveViewModel.liveClient, cameraManager)
                    )
                }
        } else {
            null
        }
        val useCases = listOfNotNull<UseCase>(preview, capture, analysis).toTypedArray()

        try {
            cameraProvider.unbindAll()
            try {
                cameraProvider.bindToLifecycle(
                    lifecycleOwner,
                    CameraSelector.DEFAULT_FRONT_CAMERA,
                    *useCases
                )
            } catch (_: Exception) {
                cameraProvider.bindToLifecycle(
                    lifecycleOwner,
                    CameraSelector.DEFAULT_BACK_CAMERA,
                    *useCases
                )
            }
            imageCapture = capture
            imageAnalysis = analysis
            captureError = null
        } catch (_: Exception) {
            captureError = "Unable to start the camera."
        }
    }

    if (!liveMode && uiState.result != null) {
        ResultScreen(
            result = uiState.result!!,
            savedToHistory = uiState.savedToHistory,
            onSpeak = viewModel::speakResult,
            onAgain = viewModel::clearResult,
            onSave = viewModel::saveResult,
            onViewHistory = onOpenHistory
        )
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        Text(
            text = "Translate",
            style = MaterialTheme.typography.headlineMedium
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = if (liveMode) {
                "Live mode streams camera frames to the 2Sign server, which follows your hands and shoulders and builds a sentence from the signs it is sure about."
            } else {
                "Position your sign inside the guide, then tap Translate Sign. Only the photo you take is sent."
            },
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.75f)
        )
        Spacer(Modifier.height(12.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ModeButton(
                text = "Photo",
                selected = !liveMode,
                modifier = Modifier.weight(1f),
                onClick = {
                    liveViewModel.stop()
                    liveMode = false
                }
            )
            ModeButton(
                text = "Live",
                selected = liveMode,
                modifier = Modifier.weight(1f),
                onClick = {
                    viewModel.clearError()
                    liveMode = true
                }
            )
        }
        Spacer(Modifier.height(12.dp))

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(20.dp))
                .semantics { contentDescription = "Camera preview with sign guide area" }
        ) {
            when {
                !hasPermission -> {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = if (permissionDenied) {
                                    "Camera permission is required to translate signs."
                                } else {
                                    "Requesting camera permission…"
                                },
                                style = MaterialTheme.typography.bodyLarge
                            )
                            Spacer(Modifier.height(12.dp))
                            if (permissionDenied) {
                                SecondaryButton(
                                    text = "Grant Camera Permission",
                                    onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) }
                                )
                            }
                        }
                    }
                }

                else -> {
                    AndroidView(
                        factory = { ctx ->
                            PreviewView(ctx).apply {
                                scaleType = PreviewView.ScaleType.FILL_CENTER
                                previewView = this
                            }
                        },
                        modifier = Modifier.fillMaxSize()
                    )

                    if (!liveMode) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.Center)
                                .fillMaxWidth(0.72f)
                                .aspectRatio(0.75f)
                                .border(3.dp, SignBridgeGreen.copy(alpha = 0.9f), RoundedCornerShape(16.dp))
                        )
                    }

                    if (!liveMode && uiState.isTranslating) {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                CircularProgressIndicator(color = SignBridgeGreen)
                                Spacer(Modifier.height(12.dp))
                                Text("Translating…", style = MaterialTheme.typography.titleLarge)
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        if (liveMode) {
            LivePanel(
                state = liveState,
                enabled = hasPermission,
                onStart = {
                    liveViewModel.clearError()
                    liveViewModel.start()
                },
                onStop = liveViewModel::stop,
                onClear = liveViewModel::clearSentence,
                onSpeak = liveViewModel::speakSentence,
                onSave = liveViewModel::saveSentence
            )
        } else {
            val error = uiState.errorMessage ?: captureError
            if (error != null) {
                Text(
                    text = error,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(bottom = 8.dp)
                )
            }

            PrimaryButton(
                text = if (uiState.isTranslating) "Translating…" else "Translate Sign",
                enabled = hasPermission && !uiState.isTranslating,
                onClick = {
                    val capture = imageCapture
                    if (capture == null) {
                        captureError = "Camera is not ready yet."
                        return@PrimaryButton
                    }
                    captureError = null
                    viewModel.clearError()
                    scope.launch {
                        try {
                            val bytes = cameraManager.captureJpeg(capture, context)
                            viewModel.translateCapturedImage(bytes)
                        } catch (_: Exception) {
                            captureError = "Could not capture the image. Please try again."
                        }
                    }
                },
                contentDescription = "Capture sign and send to translation service"
            )
        }
    }
}

@Composable
private fun ModeButton(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(14.dp)
    val buttonModifier = modifier.heightIn(min = 44.dp)
    if (selected) {
        Button(onClick = onClick, modifier = buttonModifier, shape = shape) { Text(text) }
    } else {
        OutlinedButton(onClick = onClick, modifier = buttonModifier, shape = shape) { Text(text) }
    }
}

@Composable
private fun LivePanel(
    state: LiveUiState,
    enabled: Boolean,
    onStart: () -> Unit,
    onStop: () -> Unit,
    onClear: () -> Unit,
    onSpeak: () -> Unit,
    onSave: () -> Unit
) {
    val running = state.connection != LiveConnection.Stopped
    AppCard {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = when (state.connection) {
                    LiveConnection.Stopped -> "Live: stopped"
                    LiveConnection.Connecting -> "Live: connecting"
                    LiveConnection.Live -> "Live: watching"
                    LiveConnection.Reconnecting -> "Live: reconnecting"
                },
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary
            )
            Text(text = state.hint, style = MaterialTheme.typography.bodyMedium)
            if (state.sentence.isNotEmpty()) {
                Text(text = state.sentence, style = MaterialTheme.typography.headlineSmall)
                Text(
                    text = "Signs: " + state.signLabels.joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
                )
                state.lastConfidence?.let {
                    Text(
                        text = "Last sign confidence: ${(it.coerceIn(0f, 1f) * 100f).roundToInt()}%",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
                    )
                }
            }
        }
    }

    state.errorMessage?.let {
        Text(
            text = it,
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(top = 8.dp)
        )
    }

    Spacer(Modifier.height(8.dp))
    PrimaryButton(
        text = if (running) "Stop" else "Start live translation",
        enabled = enabled,
        onClick = if (running) onStop else onStart
    )
    Spacer(Modifier.height(8.dp))
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SecondaryButton(
            text = "Clear",
            onClick = onClear,
            enabled = state.sentence.isNotEmpty(),
            modifier = Modifier.weight(1f)
        )
        SecondaryButton(
            text = "Speak",
            onClick = onSpeak,
            enabled = state.sentence.isNotEmpty(),
            modifier = Modifier.weight(1f)
        )
        SecondaryButton(
            text = if (state.savedToHistory) "Saved" else "Save",
            onClick = onSave,
            enabled = state.sentence.isNotEmpty() && !state.savedToHistory,
            modifier = Modifier.weight(1f)
        )
    }
}
