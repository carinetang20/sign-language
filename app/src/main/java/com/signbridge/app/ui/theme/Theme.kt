package com.signbridge.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val SignBridgeGreen = Color(0xFF22C55E)
val SignBridgeTeal = Color(0xFF14B8A6)
val SignBridgeBgLight = Color(0xFFF8FAFC)
val SignBridgeBgDark = Color(0xFF0F172A)
val SignBridgeSurfaceLight = Color(0xFFFFFFFF)
val SignBridgeSurfaceDark = Color(0xFF1E293B)
val SignBridgeOnLight = Color(0xFF0F172A)
val SignBridgeOnDark = Color(0xFFF8FAFC)

private val LightColors = lightColorScheme(
    primary = SignBridgeGreen,
    onPrimary = Color.White,
    secondary = SignBridgeTeal,
    onSecondary = Color.White,
    background = SignBridgeBgLight,
    onBackground = SignBridgeOnLight,
    surface = SignBridgeSurfaceLight,
    onSurface = SignBridgeOnLight,
    error = Color(0xFFDC2626),
    onError = Color.White
)

private val DarkColors = darkColorScheme(
    primary = SignBridgeGreen,
    onPrimary = Color.White,
    secondary = SignBridgeTeal,
    onSecondary = Color.White,
    background = SignBridgeBgDark,
    onBackground = SignBridgeOnDark,
    surface = SignBridgeSurfaceDark,
    onSurface = SignBridgeOnDark,
    error = Color(0xFFF87171),
    onError = Color.Black
)

private val AppTypography = androidx.compose.material3.Typography(
    displayLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 36.sp,
        lineHeight = 42.sp
    ),
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 34.sp
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 22.sp,
        lineHeight = 28.sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 18.sp,
        lineHeight = 26.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 24.sp
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp
    )
)

@Composable
fun SignBridgeTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = AppTypography,
        content = content
    )
}
