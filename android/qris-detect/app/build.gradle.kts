import com.android.build.gradle.internal.api.BaseVariantOutputImpl

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "id.makeitbetter.qrisdetect"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.makeitbetter.qrisdetect"
        minSdk = 26
        targetSdk = 35
        versionCode = 11
        versionName = "1.8.1"
    }

    buildTypes {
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

    applicationVariants.configureEach {
        outputs.configureEach {
            (this as BaseVariantOutputImpl).outputFileName = "qris-detect.apk"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.browser:browser:1.8.0")
}
