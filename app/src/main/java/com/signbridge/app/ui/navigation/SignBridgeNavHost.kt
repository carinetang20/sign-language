package com.signbridge.app.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.History
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.signbridge.app.SignBridgeApplication
import com.signbridge.app.data.local.HistoryRepository
import com.signbridge.app.data.model.HistoryItem
import com.signbridge.app.ui.screens.about.AboutScreen
import com.signbridge.app.ui.screens.camera.CameraScreen
import com.signbridge.app.data.remote.ApiConfig
import com.signbridge.app.ui.screens.camera.LiveTranslateViewModel
import com.signbridge.app.ui.screens.camera.TranslateViewModel
import com.signbridge.app.ui.screens.history.HistoryDetailScreen
import com.signbridge.app.ui.screens.history.HistoryScreen
import com.signbridge.app.ui.screens.history.HistoryViewModel
import com.signbridge.app.ui.screens.home.HomeScreen
import com.signbridge.app.ui.screens.learn.LearnScreen
import com.signbridge.app.ui.screens.learn.SupportedSignsScreen
import com.signbridge.app.ui.screens.onboarding.OnboardingScreen
import com.signbridge.app.ui.screens.privacy.PrivacyScreen
import com.signbridge.app.ui.screens.settings.SettingsScreen
import com.signbridge.app.ui.screens.settings.SettingsViewModel
import com.signbridge.app.ui.screens.splash.SplashScreen
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

private data class BottomDest(
    val route: String,
    val label: String,
    val icon: ImageVector,
    val emphasized: Boolean = false
)

private val bottomDestinations = listOf(
    BottomDest(Routes.HOME, "Home", Icons.Filled.Home),
    BottomDest(Routes.LEARN, "Learn", Icons.Filled.MenuBook),
    BottomDest(Routes.TRANSLATE, "Translate", Icons.Filled.CameraAlt, emphasized = true),
    BottomDest(Routes.HISTORY, "History", Icons.Outlined.History),
    BottomDest(Routes.SETTINGS, "Settings", Icons.Filled.Settings)
)

@Composable
fun SignBridgeNavHost() {
    val context = LocalContext.current
    val app = context.applicationContext as SignBridgeApplication
    val container = app.container
    val rootNav = rememberNavController()
    val scope = rememberCoroutineScope()

    NavHost(navController = rootNav, startDestination = Routes.SPLASH) {
        composable(Routes.SPLASH) {
            SplashScreen(
                onFinished = {
                    scope.launch {
                        val completed = container.settingsRepository.onboardingComplete.first()
                        rootNav.navigate(if (completed) Routes.MAIN else Routes.ONBOARDING) {
                            popUpTo(Routes.SPLASH) { inclusive = true }
                        }
                    }
                }
            )
        }
        composable(Routes.ONBOARDING) {
            OnboardingScreen(
                onComplete = {
                    scope.launch {
                        container.settingsRepository.setOnboardingComplete(true)
                        rootNav.navigate(Routes.MAIN) {
                            popUpTo(Routes.ONBOARDING) { inclusive = true }
                        }
                    }
                }
            )
        }
        composable(Routes.MAIN) {
            MainScaffold(
                onReplayOnboarding = {
                    rootNav.navigate(Routes.ONBOARDING) {
                        popUpTo(Routes.MAIN) { inclusive = true }
                    }
                }
            )
        }
    }
}

@Composable
private fun MainScaffold(onReplayOnboarding: () -> Unit) {
    val context = LocalContext.current
    val app = context.applicationContext as SignBridgeApplication
    val container = app.container
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route
    val showBottomBar = currentRoute in bottomDestinations.map { it.route }

    Scaffold(
        bottomBar = {
            if (showBottomBar) {
                NavigationBar {
                    bottomDestinations.forEach { dest ->
                        val selected = currentRoute == dest.route
                        NavigationBarItem(
                            selected = selected,
                            onClick = {
                                navController.navigate(dest.route) {
                                    popUpTo(navController.graph.findStartDestination().id) {
                                        saveState = true
                                    }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = {
                                Icon(dest.icon, contentDescription = dest.label)
                            },
                            label = {
                                Text(
                                    dest.label,
                                    style = if (dest.emphasized) {
                                        MaterialTheme.typography.labelLarge
                                    } else {
                                        MaterialTheme.typography.labelMedium
                                    }
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = MaterialTheme.colorScheme.primary,
                                selectedTextColor = MaterialTheme.colorScheme.primary
                            )
                        )
                    }
                }
            }
        }
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = Routes.HOME,
            modifier = Modifier.padding(padding)
        ) {
            composable(Routes.HOME) {
                HomeScreen(
                    onStartTranslating = {
                        navController.navigate(Routes.TRANSLATE) {
                            launchSingleTop = true
                        }
                    },
                    onLearn = { navController.navigate(Routes.LEARN) },
                    onSupportedSigns = { navController.navigate(Routes.SUPPORTED_SIGNS) },
                    onHistory = { navController.navigate(Routes.HISTORY) },
                    onSettings = { navController.navigate(Routes.SETTINGS) },
                    onAbout = { navController.navigate(Routes.ABOUT) }
                )
            }
            composable(Routes.LEARN) {
                LearnScreen(onOpenSupportedSigns = {
                    navController.navigate(Routes.SUPPORTED_SIGNS)
                })
            }
            composable(Routes.SUPPORTED_SIGNS) { SupportedSignsScreen() }
            composable(Routes.TRANSLATE) {
                val translateVm: TranslateViewModel = viewModel(
                    factory = TranslateViewModel.Factory(
                        container.translationRepository,
                        container.historyRepository,
                        container.settingsRepository,
                        container.textToSpeechManager
                    )
                )
                val liveVm: LiveTranslateViewModel = viewModel(
                    factory = LiveTranslateViewModel.Factory(
                        container.liveMatchClient,
                        container.historyRepository,
                        container.settingsRepository,
                        container.textToSpeechManager,
                        ApiConfig::liveUnavailableReason
                    )
                )
                CameraScreen(
                    viewModel = translateVm,
                    liveViewModel = liveVm,
                    onOpenHistory = { navController.navigate(Routes.HISTORY) }
                )
            }
            composable(Routes.HISTORY) {
                val historyVm: HistoryViewModel = viewModel(
                    factory = HistoryViewModel.Factory(container.historyRepository)
                )
                HistoryScreen(
                    viewModel = historyVm,
                    onOpenDetail = { id -> navController.navigate(Routes.historyDetail(id)) }
                )
            }
            composable(
                route = Routes.HISTORY_DETAIL,
                arguments = listOf(navArgument("id") { type = NavType.LongType })
            ) { entry ->
                val id = entry.arguments?.getLong("id") ?: -1L
                val detailVm: HistoryDetailViewModel = viewModel(
                    factory = HistoryDetailViewModel.Factory(container.historyRepository, id)
                )
                val item by detailVm.item.collectAsStateWithLifecycle()
                HistoryDetailScreen(
                    item = item,
                    onBack = { navController.popBackStack() }
                )
            }
            composable(Routes.SETTINGS) {
                val settingsVm: SettingsViewModel = viewModel(
                    factory = SettingsViewModel.Factory(
                        container.settingsRepository,
                        container.historyRepository,
                        container.translationRepository
                    )
                )
                SettingsScreen(
                    viewModel = settingsVm,
                    onAbout = { navController.navigate(Routes.ABOUT) },
                    onPrivacy = { navController.navigate(Routes.PRIVACY) },
                    onOnboardingReset = onReplayOnboarding
                )
            }
            composable(Routes.ABOUT) { AboutScreen() }
            composable(Routes.PRIVACY) { PrivacyScreen() }
        }
    }
}

class HistoryDetailViewModel(
    historyRepository: HistoryRepository,
    id: Long
) : ViewModel() {
    private val _item = MutableStateFlow<HistoryItem?>(null)
    val item: StateFlow<HistoryItem?> = _item.asStateFlow()

    init {
        viewModelScope.launch {
            _item.value = historyRepository.getById(id)
        }
    }

    class Factory(
        private val historyRepository: HistoryRepository,
        private val id: Long
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            HistoryDetailViewModel(historyRepository, id) as T
    }
}
