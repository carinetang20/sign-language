package com.signbridge.app

import android.app.Application
import com.signbridge.app.di.AppContainer

class SignBridgeApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
