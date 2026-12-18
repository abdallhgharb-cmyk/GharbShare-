import com.google.gms.googleservices.GoogleServicesPlugin.MissingGoogleServicesStrategy
import java.io.File
import java.util.Base64

plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.kotlin.compose)
  alias(libs.plugins.google.devtools.ksp)
  alias(libs.plugins.secrets)
  alias(libs.plugins.google.services)
}

android {
  namespace = "com.example"
  // Compile with API 36 for AndroidX dependencies while targeting Android 15 (API 35) and supporting down to Android 5.0 (API 21)
  compileSdk = 36

  // Netty ships the same index metadata in multiple JARs; it is not needed in the APK.
  packaging {
    resources {
      excludes += setOf("/META-INF/INDEX.LIST", "/META-INF/io.netty.versions.properties")
    }
  }

  defaultConfig {
    applicationId = "com.aistudio.supershare.krvwpx"
    // Full compatibility: Android 5.0 Lollipop (API 21) through Android 15 (API 35)
    minSdk = 21
    targetSdk = 35
    versionCode = 280
    versionName = "2.8.0"
    multiDexEnabled = true

    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

    ndk {
      abiFilters += listOf("armeabi-v7a", "arm64-v8a", "x86", "x86_64")
    }
  }

  // Produce a single universal APK installable across all ABIs & screen densities
  splits {
    abi { isEnable = false }
  }

  signingConfigs {
    create("release") {
      val envKeystore = System.getenv("KEYSTORE_PATH")
      val defaultUploadKeystore = file("${rootDir}/my-upload-key.jks")
      val fallbackDebugKeystore = file("${rootDir}/debug.keystore")
      val useUploadKeystore = !envKeystore.isNullOrBlank() || defaultUploadKeystore.exists()

      storeFile = when {
        !envKeystore.isNullOrBlank() -> file(envKeystore)
        defaultUploadKeystore.exists() -> defaultUploadKeystore
        else -> fallbackDebugKeystore
      }
      storePassword = System.getenv("STORE_PASSWORD") ?: if (!useUploadKeystore) "android" else ""
      keyAlias = if (useUploadKeystore) "upload" else "androiddebugkey"
      keyPassword = System.getenv("KEY_PASSWORD") ?: if (!useUploadKeystore) "android" else ""

      // Enable v1 (JAR for Android 5.0-6.0) + v2/v3/v4 (Android 7.0-15)
      enableV1Signing = true
      enableV2Signing = true
      enableV3Signing = true
      enableV4Signing = true
    }
    create("debugConfig") {
      storeFile = file("${rootDir}/debug.keystore")
      storePassword = "android"
      keyAlias = "androiddebugkey"
      keyPassword = "android"
      enableV1Signing = true
      enableV2Signing = true
      enableV3Signing = true
      enableV4Signing = true
    }
  }

  buildTypes {
    release {
      isCrunchPngs = false
      isMinifyEnabled = false
      isShrinkResources = false
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
      signingConfig = signingConfigs.getByName("release")
    }
    debug {
      signingConfig = signingConfigs.getByName("debugConfig")
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_11
    targetCompatibility = JavaVersion.VERSION_11
  }

  buildFeatures {
    compose = true
    buildConfig = true
  }

  testOptions { unitTests { isIncludeAndroidResources = true } }

  dependenciesInfo {
    includeInApk = false
    includeInBundle = true
  }
}

secrets {
  propertiesFileName = ".env"
  defaultPropertiesFileName = ".env.example"
  ignoreList.add("FIREBASE_APPCHECK_DEBUG_TOKEN")
}

googleServices { missingGoogleServicesStrategy = MissingGoogleServicesStrategy.WARN }

dependencies {
  implementation(platform(libs.androidx.compose.bom))
  implementation(libs.androidx.activity.compose)
  implementation(libs.androidx.compose.material.icons.core)
  implementation(libs.androidx.compose.material.icons.extended)
  implementation(libs.androidx.compose.material3)
  implementation(libs.androidx.compose.ui)
  implementation(libs.androidx.compose.ui.graphics)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.androidx.lifecycle.runtime.ktx)
  implementation(libs.androidx.lifecycle.viewmodel.compose)
  implementation(libs.coil.compose)
  implementation(libs.zxing.core)
  implementation(libs.zxing.android.embedded)
  implementation(libs.glide)
  implementation(libs.kotlinx.coroutines.android)
  implementation(libs.kotlinx.coroutines.core)

  // Media3 ExoPlayer Suite
  implementation(libs.androidx.media3.exoplayer)
  implementation(libs.androidx.media3.ui)
  implementation(libs.androidx.media3.common)

  // Ktor Server Engine
  implementation(libs.ktor.server.core)
  implementation(libs.ktor.server.netty)
  implementation(libs.ktor.server.cio)

  implementation(platform(libs.firebase.bom))
  implementation(libs.firebase.firestore)
  implementation(libs.firebase.auth)
  implementation(libs.androidx.credentials)
  implementation(libs.androidx.credentials.play.services)
  implementation(libs.googleid)
  implementation(libs.okhttp)
  testImplementation(libs.androidx.compose.ui.test.junit4)
  testImplementation(libs.androidx.core)
  testImplementation(libs.androidx.junit)
  testImplementation(libs.junit)
  testImplementation(libs.kotlinx.coroutines.test)
  testImplementation(libs.robolectric)
  androidTestImplementation(platform(libs.androidx.compose.bom))
  androidTestImplementation(libs.androidx.compose.ui.test.junit4)
  androidTestImplementation(libs.androidx.espresso.core)
  androidTestImplementation(libs.androidx.junit)
  androidTestImplementation(libs.androidx.runner)
  debugImplementation(libs.androidx.compose.ui.test.manifest)
  debugImplementation(libs.androidx.compose.ui.tooling)
}

// -----------------------------------------------------------------------------
// Gradle Tasks: Resource Verification + Universal Signed APK Packaging (API 21-35)
// -----------------------------------------------------------------------------
tasks.register("verifyRequiredResources") {
  group = "verification"
  description = "Verifies that all required Android 5.0-15 resources, icons, FileProvider XML, and ProGuard rules exist."
  val projectDirRef = layout.projectDirectory
  val rootDirRef = rootProject.layout.projectDirectory
  doLast {
    val requiredPaths = listOf(
      "src/main/AndroidManifest.xml",
      "src/main/res/values/strings.xml",
      "src/main/res/xml/file_paths.xml",
      "src/main/res/xml/backup_rules.xml",
      "src/main/res/xml/data_extraction_rules.xml",
      "src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
      "proguard-rules.pro"
    )
    val missing = requiredPaths.filter { !projectDirRef.file(it).asFile.exists() }
    if (missing.isNotEmpty()) {
      throw GradleException("Missing required Android resources before APK packaging: $missing")
    }
    val debugKeystore = rootDirRef.file("debug.keystore").asFile
    val debugKeystoreBase64 = rootDirRef.file("debug.keystore.base64").asFile
    if (!debugKeystore.exists() && debugKeystoreBase64.exists()) {
      val cleanBase64 = debugKeystoreBase64.readText().replace(Regex("\\s+"), "")
      debugKeystore.writeBytes(Base64.getDecoder().decode(cleanBase64))
      println("[GharbShare] Decoded debug.keystore automatically for universal APK signing.")
    }
    println("[GharbShare] Verified all ${requiredPaths.size} required resource files for Android 5.0-15.")
  }
}

tasks.register("buildAndSignUniversalApk") {
  group = "build"
  description = "Assembles all dependencies, verifies resources, and packages the signed Universal APK (Android 5.0 - 15)."
  dependsOn("verifyRequiredResources", "assembleRelease")

  val releaseApkDirProvider = layout.buildDirectory.dir("outputs/apk/release")
  val universalDirProvider = layout.buildDirectory.dir("outputs/universal-apk")
  val versionNameStr = android.defaultConfig.versionName ?: "2.8.0"
  val minSdkVal = android.defaultConfig.minSdk ?: 21
  val targetSdkVal = android.defaultConfig.targetSdk ?: 35

  doLast {
    val releaseApkDir = releaseApkDirProvider.get().asFile
    val universalDir = universalDirProvider.get().asFile
    universalDir.mkdirs()

    val apkFiles = releaseApkDir.listFiles { file ->
      file.extension == "apk" && !file.name.contains("unsigned")
    }?.sortedByDescending { it.lastModified() } ?: emptyList()

    if (apkFiles.isEmpty()) {
      throw GradleException("No signed release APK found in ${releaseApkDir.absolutePath}")
    }

    val sourceApk = apkFiles.first()
    val outputApk = File(universalDir, "GharbShare-v${versionNameStr}-universal-signed.apk")
    sourceApk.copyTo(outputApk, overwrite = true)

    println("[GharbShare] Universal Signed APK ready: ${outputApk.absolutePath} (${outputApk.length()} bytes)")
    println("[GharbShare] Supported OS Range: Android 5.0 (API ${minSdkVal}) -> Android 15 (API ${targetSdkVal})")
  }
}

tasks.matching { it.name == "validateSigningRelease" || it.name == "packageRelease" }.configureEach {
  dependsOn("verifyRequiredResources")
}
