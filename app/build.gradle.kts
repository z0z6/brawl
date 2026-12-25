plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "pl.arenabrawl"
    compileSdk = 34

    defaultConfig {
        applicationId = "pl.arenabrawl"
        minSdk = 24
        targetSdk = 34
        versionCode = 5
        versionName = "3.2"
    }

    // Stały podpis: klucz przychodzi z sekretu GitHuba (patrz README). Bez niego Gradle użyje
    // jednorazowego klucza debug, a taka wersja nie zaktualizuje już zainstalowanej gry.
    val keystore: String? = System.getenv("ARENA_KEYSTORE")
    if (!keystore.isNullOrEmpty()) {
        signingConfigs.create("arena") {
            storeFile = file(keystore)
            storePassword = System.getenv("ARENA_KEYSTORE_PASSWORD")
            keyAlias = "arena"
            keyPassword = System.getenv("ARENA_KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        debug {
            signingConfigs.findByName("arena")?.let { signingConfig = it }
        }
        release {
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
