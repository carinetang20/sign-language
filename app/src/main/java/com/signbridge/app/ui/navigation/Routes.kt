package com.signbridge.app.ui.navigation

object Routes {
    const val SPLASH = "splash"
    const val ONBOARDING = "onboarding"
    const val MAIN = "main"
    const val HOME = "home"
    const val LEARN = "learn"
    const val TRANSLATE = "translate"
    const val HISTORY = "history"
    const val SETTINGS = "settings"
    const val RESULT = "result"
    const val SUPPORTED_SIGNS = "supported_signs"
    const val ABOUT = "about"
    const val PRIVACY = "privacy"
    const val HISTORY_DETAIL = "history_detail/{id}"

    fun historyDetail(id: Long) = "history_detail/$id"
}
