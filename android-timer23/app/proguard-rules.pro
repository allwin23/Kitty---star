# ProGuard rules for Timer23 WebView bridge
-keepclassmembers class com.studypartner.timer23.MainActivity$Timer23AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
