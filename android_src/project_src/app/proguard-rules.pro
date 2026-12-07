# ====================================================================
# AGGRESSIVE SHRINKING, OPTIMIZATION & OBFUSCATION RULES (R8 / ProGuard)
# Project: GharbShare Super-App (Android APK Optimization)
# ====================================================================

# 1. General Optimization & Shrinking
-optimizationpasses 5
-dontusemixedcaseclassnames
-dontskipnonpubliclibraryclasses
-verbose

# 2. Aggressive Stripping of Unneeded Attributes & Logging
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
}

# 3. Android Jetpack Compose Optimization Rules
-keepclassmembers class * extends androidx.compose.ui.Modifier { *; }
-dontwarn androidx.compose.**
-keep class androidx.compose.runtime.** { *; }

# 4. Kotlin Coroutines Optimization
-dontwarn kotlinx.coroutines.**
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}

# 5. Firebase & Google Services Rules
-keepattributes *Annotation*,EnclosingMethod,InnerClasses
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }

# 6. OkHttp & Networking
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }
-keep interface okhttp3.** { *; }
-dontwarn javax.annotation.**

# 7. QR Scanner & ZXing Rules
-dontwarn com.google.zxing.**
-keep class com.google.zxing.** { *; }
-keep class com.journeyapps.barcodescanner.** { *; }

# 8. Data Models & Entities (Keep names for serialization)
-keepclassmembers class com.example.model.** {
    <fields>;
    <methods>;
}

# 9. Android Architecture Components & Services
-keep public class * extends android.app.Activity
-keep public class * extends android.app.Application
-keep public class * extends android.app.Service
-keep public class * extends android.content.BroadcastReceiver
-keep public class * extends android.content.ContentProvider

# 10. Native Methods Preservation
-keepclasseswithmembernames class * {
    native <methods>;
}
