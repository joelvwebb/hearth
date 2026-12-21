plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
// The app itself is the web app in ../web, copied into assets/web by sync-web.sh.
android {
    namespace = "org.hearth.family"
    base.archivesName.set("Hearth-phone-" + ((findProperty("versionName") as String?) ?: "1.5.0"))   // version in the file name
    compileSdk = 34
    defaultConfig {
        applicationId = "org.hearth.family"
        minSdk = 26
        targetSdk = 34
        versionCode = (findProperty("versionCode") as String?)?.toInt() ?: 6
        versionName = (findProperty("versionName") as String?) ?: "1.5.0"
        buildConfigField("String", "START", "\"file:///android_asset/web/index.html\"")
        buildConfigField("boolean", "TV", "false")
    }
    buildFeatures { buildConfig = true }
    sourceSets["main"].java.srcDirs("src/widgets/java")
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
