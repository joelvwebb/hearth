plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
// Android TV edition: same web app, loaded in "TV board" mode, and the same Kotlin shell and assets as the phone app.
android {
    namespace = "org.hearth.family"
    base.archivesName.set("Hearth-tv-" + ((findProperty("versionName") as String?) ?: "1.0.0"))
    compileSdk = 34
    defaultConfig {
        applicationId = "org.hearth.family.tv"
        minSdk = 26
        targetSdk = 34
        versionCode = (findProperty("versionCode") as String?)?.toInt() ?: 1
        versionName = (findProperty("versionName") as String?) ?: "1.0.0"
        resValue("string", "app_name", "Hearth Board " + versionName)   // the launcher label shows the version
        buildConfigField("String", "START", "\"file:///android_asset/web/index.html?tv=1\"")
        buildConfigField("boolean", "TV", "true")
    }
    buildFeatures { buildConfig = true }
    sourceSets["main"].java.srcDirs("../app/src/main/java")
    sourceSets["main"].assets.srcDirs("../app/src/main/assets")
    // Releases are signed with your own key when these are set (see docs/android.md); otherwise they stay unsigned.
    val ks = System.getenv("HEARTH_KEYSTORE")
    signingConfigs {
        if (ks != null) create("release") {
            storeFile = file(ks); storePassword = System.getenv("HEARTH_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("HEARTH_KEY_ALIAS"); keyPassword = System.getenv("HEARTH_KEY_PASSWORD")
        }
    }
    buildTypes { release { isMinifyEnabled = false; if (ks != null) signingConfig = signingConfigs.getByName("release") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    dependenciesInfo { includeInApk = false; includeInBundle = false }
    lint { abortOnError = false }
}
