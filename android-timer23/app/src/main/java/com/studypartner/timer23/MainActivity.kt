package com.studypartner.timer23

import android.annotation.SuppressLint
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.InputStream
import java.net.URLConnection

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            fileUploadCallback?.onReceiveValue(uris)
            fileUploadCallback = null
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            setBackgroundColor(0xFF086288.toInt())
        }
        setContentView(webView)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT

        webView.addJavascriptInterface(Timer23AndroidBridge(this), "Timer23Android")

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?,
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = callback
                return try {
                    val intent = params?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    fileUploadCallback = null
                    false
                }
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? {
                val url = request.url
                if (url.host == APP_HOST) {
                    return serveExportedAsset(url.encodedPath ?: "/")
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean {
                val url = request.url
                if (url.scheme == "timer23") {
                    view.loadUrl(deepLinkToWebUrl(url))
                    return true
                }
                if (url.host == APP_HOST) {
                    return false
                }
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (_: Exception) {
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            },
        )

        val initialUrl = resolveIntentUrl(intent) ?: "$BASE_ORIGIN/"
        webView.loadUrl(initialUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val target = resolveIntentUrl(intent)
        if (target != null) {
            webView.loadUrl(target)
        }
    }

    private fun resolveIntentUrl(intent: Intent?): String? {
        val data = intent?.data ?: return null
        return if (data.scheme == "timer23") {
            deepLinkToWebUrl(data)
        } else if (data.host == APP_HOST) {
            data.toString()
        } else {
            null
        }
    }

    private fun deepLinkToWebUrl(uri: Uri): String {
        val route = listOfNotNull(uri.host, uri.path?.trimStart('/'))
            .filter { it.isNotEmpty() }
            .joinToString("/")
            .trimEnd('/')
        val pathPart = if (route.isEmpty()) "/" else "/$route/"
        val query = uri.encodedQuery?.let { "?$it" } ?: ""
        return "$BASE_ORIGIN$pathPart$query"
    }

    private fun serveExportedAsset(rawPath: String): WebResourceResponse {
        val clean = rawPath.trimStart('/')
        val candidates = buildList {
            if (clean.isEmpty()) {
                add("web/index.html")
            } else {
                add("web/$clean")
                val stripped = clean.trimEnd('/')
                add("web/$stripped/index.html")
                add("web/$stripped.html")
            }
        }

        for (candidate in candidates) {
            val stream = openAssetOrNull(candidate)
            if (stream != null) {
                return WebResourceResponse(guessMimeType(candidate), "UTF-8", stream)
            }
        }

        val fallback = openAssetOrNull("web/404.html")
            ?: ByteArrayInputStream("Not Found".toByteArray(Charsets.UTF_8))
        return WebResourceResponse("text/html", "UTF-8", 404, "Not Found", emptyMap(), fallback)
    }

    private fun openAssetOrNull(assetPath: String): InputStream? {
        return try {
            assets.open(assetPath)
        } catch (_: Exception) {
            null
        }
    }

    private fun guessMimeType(path: String): String {
        val lower = path.lowercase()
        return when {
            lower.endsWith(".html") -> "text/html"
            lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
            lower.endsWith(".css") -> "text/css"
            lower.endsWith(".json") || lower.endsWith(".webmanifest") -> "application/json"
            lower.endsWith(".txt") -> "text/plain"
            lower.endsWith(".svg") -> "image/svg+xml"
            lower.endsWith(".png") -> "image/png"
            lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
            lower.endsWith(".webp") -> "image/webp"
            lower.endsWith(".woff2") -> "font/woff2"
            lower.endsWith(".woff") -> "font/woff"
            else -> URLConnection.guessContentTypeFromName(lower) ?: "application/octet-stream"
        }
    }

    inner class Timer23AndroidBridge(private val ctx: Context) {

        @JavascriptInterface
        fun isNativeApp(): Boolean = true

        @JavascriptInterface
        fun syncWidgetTasks(payloadJson: String) {
            val prefs = ctx.getSharedPreferences(TodoWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(TodoWidgetProvider.KEY_PAYLOAD, payloadJson).apply()
            TodoWidgetProvider.updateAllWidgets(ctx)
        }

        @JavascriptInterface
        fun getWidgetStatus(): String {
            val mgr = AppWidgetManager.getInstance(ctx)
            val component = ComponentName(ctx, TodoWidgetProvider::class.java)
            val count = mgr.getAppWidgetIds(component).size
            val canPin = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && mgr.isRequestPinAppWidgetSupported
            return JSONObject().apply {
                put("canPin", canPin)
                put("widgetCount", count)
            }.toString()
        }

        @JavascriptInterface
        fun requestPinWidget(): String {
            val mgr = AppWidgetManager.getInstance(ctx)
            val component = ComponentName(ctx, TodoWidgetProvider::class.java)
            val count = mgr.getAppWidgetIds(component).size
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && mgr.isRequestPinAppWidgetSupported) {
                val pinned = mgr.requestPinAppWidget(component, null, null)
                if (pinned) {
                    return JSONObject().apply {
                        put("status", "requested")
                        put("widgetCount", count)
                    }.toString()
                }
            }
            return JSONObject().apply {
                put("status", "unsupported")
                put("widgetCount", count)
            }.toString()
        }

        @JavascriptInterface
        fun setKeepScreenAwake(keep: Boolean) {
            runOnUiThread {
                if (keep) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }
        }
    }

    companion object {
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val BASE_ORIGIN = "https://$APP_HOST"
    }
}
