plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
// Hearth Kids: the web app in kid mode, wrapped in a launcher that a parent sets up as the phone's device owner (docs/kids.md).
android {
    namespace = "org.hearth.family.kids"
    base.archivesName.set("Hearth-kids-" + ((findProperty("versionName") as String?) ?: "1.4.0"))
    compileSdk = 34
    defaultConfig {
        applicationId = "org.hearth.family.kids"
        minSdk = 26
        targetSdk = 34
        versionCode = (findProperty("versionCode") as String?)?.toInt() ?: 5
        versionName = (findProperty("versionName") as String?) ?: "1.4.0"
        buildConfigField("String", "START", "\"file:///android_asset/web/index.html?kids=1\"")
    }
    buildFeatures { buildConfig = true }
    sourceSets["main"].assets.srcDirs("../app/src/main/assets")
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
