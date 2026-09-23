package com.signbridge.app.data.catalog

import com.signbridge.app.data.model.Sign

/**
 * Central catalog for Learn / Supported Signs.
 *
 * IMPORTANT: These entries are PLACEHOLDERS for UI development only.
 * Do not claim they are definitely supported by the external translation API.
 * Replace or filter this list using the provider's documentation.
 */
object SignCatalog {

    val placeholderSigns: List<Sign> = listOf(
        Sign("HELLO", "HELLO", "Hello / Greeting", "A common greeting sign. Placeholder — confirm with API provider."),
        Sign("THANK_YOU", "THANK YOU", "Thank you", "Expression of gratitude. Placeholder — confirm with API provider."),
        Sign("YES", "YES", "Yes", "Affirmative response. Placeholder — confirm with API provider."),
        Sign("NO", "NO", "No", "Negative response. Placeholder — confirm with API provider."),
        Sign("HELP", "HELP", "Help", "Request for assistance. Placeholder — confirm with API provider."),
        Sign("SORRY", "SORRY", "Sorry", "Apology. Placeholder — confirm with API provider."),
        Sign("PLEASE", "PLEASE", "Please", "Polite request. Placeholder — confirm with API provider."),
        Sign("WATER", "WATER", "Water", "Request or reference to water. Placeholder — confirm with API provider."),
        Sign("FOOD", "FOOD", "Food", "Request or reference to food. Placeholder — confirm with API provider."),
        Sign("HOME", "HOME", "Home", "Home / house. Placeholder — confirm with API provider."),
        Sign("SCHOOL", "SCHOOL", "School", "School / education. Placeholder — confirm with API provider."),
        Sign("HOSPITAL", "HOSPITAL", "Hospital", "Hospital / medical. Placeholder — confirm with API provider."),
        Sign("EMERGENCY", "EMERGENCY", "Emergency", "Urgent help. Placeholder — confirm with API provider."),
        Sign("STOP", "STOP", "Stop", "Stop / halt. Placeholder — confirm with API provider."),
        Sign("GOOD", "GOOD", "Good", "Positive evaluation. Placeholder — confirm with API provider.")
    )

    fun findById(id: String): Sign? = placeholderSigns.find { it.id.equals(id, ignoreCase = true) }
}
