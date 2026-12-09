const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const WIDGET_PACKAGE = 'com.studypartner.app.widget';
const WIDGET_PROVIDER_FQN = `${WIDGET_PACKAGE}.TodoWidgetProvider`;
const ACTION_TOGGLE_TASK = `${WIDGET_PACKAGE}.ACTION_TOGGLE_TASK`;
const ACTION_REFRESH_WIDGET = `${WIDGET_PACKAGE}.ACTION_REFRESH_WIDGET`;

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeFileIfChanged(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
}

const TODO_WIDGET_PACKAGE_KT = `package ${WIDGET_PACKAGE}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class TodoWidgetPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(TodoWidgetModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`;

const TODO_WIDGET_MODULE_KT = `package ${WIDGET_PACKAGE}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class TodoWidgetModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "TodoWidgetBridge"

  @ReactMethod
  fun syncTasks(payloadJson: String, promise: Promise) {
    try {
      val ctx = reactApplicationContext
      val prefs = ctx.getSharedPreferences(TodoWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit().putString(TodoWidgetProvider.KEY_PAYLOAD, payloadJson).apply()
      TodoWidgetProvider.updateAllWidgets(ctx)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("WIDGET_SYNC_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun consumePendingToggles(promise: Promise) {
    try {
      val ctx = reactApplicationContext
      val prefs = ctx.getSharedPreferences(TodoWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
      val pending = prefs.getString(TodoWidgetProvider.KEY_PENDING_TOGGLES, "[]") ?: "[]"
      prefs.edit().remove(TodoWidgetProvider.KEY_PENDING_TOGGLES).apply()
      promise.resolve(pending)
    } catch (e: Exception) {
      promise.reject("WIDGET_CONSUME_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getWidgetStatus(promise: Promise) {
    try {
      val ctx = reactApplicationContext
      val mgr = AppWidgetManager.getInstance(ctx)
      val provider = ComponentName(ctx, TodoWidgetProvider::class.java)
      val widgetIds = mgr.getAppWidgetIds(provider)
      val canPin =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && mgr.isRequestPinAppWidgetSupported

      val result = Arguments.createMap().apply {
        putBoolean("canPin", canPin)
        putInt("widgetCount", widgetIds.size)
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("WIDGET_STATUS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun requestPinWidget(promise: Promise) {
    try {
      val ctx = reactApplicationContext
      TodoWidgetProvider.updateAllWidgets(ctx)
      val mgr = AppWidgetManager.getInstance(ctx)
      val provider = ComponentName(ctx, TodoWidgetProvider::class.java)
      val widgetCount = mgr.getAppWidgetIds(provider).size

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && mgr.isRequestPinAppWidgetSupported) {
        val callbackIntent = Intent(ctx, TodoWidgetProvider::class.java).apply {
          action = TodoWidgetProvider.ACTION_REFRESH
        }
        val successCallback = PendingIntent.getBroadcast(
          ctx,
          9001,
          callbackIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val requested = mgr.requestPinAppWidget(provider, null, successCallback)
        val result = Arguments.createMap().apply {
          putString("status", if (requested) "requested" else "unsupported")
          putInt("widgetCount", widgetCount)
        }
        promise.resolve(result)
      } else {
        val result = Arguments.createMap().apply {
          putString("status", "unsupported")
          putInt("widgetCount", widgetCount)
        }
        promise.resolve(result)
      }
    } catch (e: Exception) {
      promise.reject("WIDGET_PIN_ERROR", e.message, e)
    }
  }
}
`;

const TODO_WIDGET_PROVIDER_KT = `package ${WIDGET_PACKAGE}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Paint
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import __APP_R_PACKAGE__.R
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class TodoWidgetProvider : AppWidgetProvider() {

  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    for (appWidgetId in appWidgetIds) {
      val views = buildRemoteViews(context)
      appWidgetManager.updateAppWidget(appWidgetId, views)
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      ACTION_TOGGLE_TASK -> {
        val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: return
        val nextCompleted = intent.getBooleanExtra(EXTRA_NEXT_COMPLETED, true)
        handleToggleTask(context, taskId, nextCompleted)
      }
      ACTION_REFRESH -> {
        updateAllWidgets(context)
      }
    }
  }

  private fun handleToggleTask(context: Context, taskId: String, nextCompleted: Boolean) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val rawPayload = prefs.getString(KEY_PAYLOAD, null) ?: return

    var supabaseUrl = ""
    var supabaseAnonKey = ""
    var accessToken = ""

    try {
      val payload = JSONObject(rawPayload)
      supabaseUrl = payload.optString("supabaseUrl", "")
      supabaseAnonKey = payload.optString("supabaseAnonKey", "")
      accessToken = payload.optString("accessToken", "")

      val tasks = payload.optJSONArray("tasks") ?: JSONArray()
      for (i in 0 until tasks.length()) {
        val item = tasks.optJSONObject(i) ?: continue
        if (item.optString("id") == taskId) {
          item.put("status", if (nextCompleted) "completed" else "pending")
        }
      }

      val pendingRaw = prefs.getString(KEY_PENDING_TOGGLES, "[]") ?: "[]"
      val pendingArr = try {
        JSONArray(pendingRaw)
      } catch (_: Exception) {
        JSONArray()
      }
      pendingArr.put(
        JSONObject().apply {
          put("taskId", taskId)
          put("completed", nextCompleted)
          put("timestamp", System.currentTimeMillis())
        },
      )

      prefs.edit()
        .putString(KEY_PAYLOAD, payload.toString())
        .putString(KEY_PENDING_TOGGLES, pendingArr.toString())
        .commit()
    } catch (_: Exception) {
      return
    }

    updateAllWidgets(context)

    if (supabaseUrl.isNotBlank() && supabaseAnonKey.isNotBlank() && accessToken.isNotBlank()) {
      val pendingResult = goAsync()
      executor.execute {
        try {
          patchTaskInSupabase(
            supabaseUrl = supabaseUrl,
            anonKey = supabaseAnonKey,
            accessToken = accessToken,
            taskId = taskId,
            completed = nextCompleted,
          )
        } catch (_: Exception) {
          // App-side reconciliation will catch up on next resume
        } finally {
          pendingResult.finish()
        }
      }
    }
  }

  private fun patchTaskInSupabase(
    supabaseUrl: String,
    anonKey: String,
    accessToken: String,
    taskId: String,
    completed: Boolean,
  ) {
    val base = supabaseUrl.trimEnd('/')
    val endpoint = "$base/rest/v1/current_tasks?id=eq.$taskId"
    val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
      requestMethod = "PATCH"
      connectTimeout = 8000
      readTimeout = 8000
      doOutput = true
      setRequestProperty("apikey", anonKey)
      setRequestProperty("Authorization", "Bearer $accessToken")
      setRequestProperty("Content-Type", "application/json")
      setRequestProperty("Prefer", "return=minimal")
    }
    try {
      val body = JSONObject().apply {
        put("status", if (completed) "completed" else "pending")
      }.toString()
      OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
        writer.write(body)
        writer.flush()
      }
      conn.responseCode
    } finally {
      conn.disconnect()
    }
  }

  companion object {
    const val PREFS_NAME = "StudyPartnerTodoWidget"
    const val KEY_PAYLOAD = "widget_payload_json"
    const val KEY_PENDING_TOGGLES = "pending_toggles_json"
    const val ACTION_TOGGLE_TASK = "${ACTION_TOGGLE_TASK}"
    const val ACTION_REFRESH = "${ACTION_REFRESH_WIDGET}"
    private const val EXTRA_TASK_ID = "extra_task_id"
    private const val EXTRA_NEXT_COMPLETED = "extra_next_completed"

    private val executor = Executors.newSingleThreadExecutor()

    private val ROW_IDS = intArrayOf(
      R.id.widget_row_0,
      R.id.widget_row_1,
      R.id.widget_row_2,
      R.id.widget_row_3,
    )
    private val CHECK_IDS = intArrayOf(
      R.id.widget_check_0,
      R.id.widget_check_1,
      R.id.widget_check_2,
      R.id.widget_check_3,
    )
    private val TITLE_IDS = intArrayOf(
      R.id.widget_title_0,
      R.id.widget_title_1,
      R.id.widget_title_2,
      R.id.widget_title_3,
    )
    private val META_IDS = intArrayOf(
      R.id.widget_meta_0,
      R.id.widget_meta_1,
      R.id.widget_meta_2,
      R.id.widget_meta_3,
    )
    private val PLAY_IDS = intArrayOf(
      R.id.widget_play_0,
      R.id.widget_play_1,
      R.id.widget_play_2,
      R.id.widget_play_3,
    )

    fun updateAllWidgets(context: Context) {
      val mgr = AppWidgetManager.getInstance(context)
      val component = ComponentName(context, TodoWidgetProvider::class.java)
      val ids = mgr.getAppWidgetIds(component)
      if (ids.isEmpty()) return
      val views = buildRemoteViews(context)
      for (id in ids) {
        mgr.updateAppWidget(id, views)
      }
    }

    private fun buildDeepLinkIntent(context: Context, uriString: String, requestCode: Int): PendingIntent {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString)).apply {
        setPackage(context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      }
      return PendingIntent.getActivity(
        context,
        requestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    private fun buildToggleIntent(
      context: Context,
      taskId: String,
      nextCompleted: Boolean,
      requestCode: Int,
    ): PendingIntent {
      val intent = Intent(context, TodoWidgetProvider::class.java).apply {
        action = ACTION_TOGGLE_TASK
        putExtra(EXTRA_TASK_ID, taskId)
        putExtra(EXTRA_NEXT_COMPLETED, nextCompleted)
      }
      return PendingIntent.getBroadcast(
        context,
        requestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    fun buildRemoteViews(context: Context): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.todo_widget_layout)
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val rawPayload = prefs.getString(KEY_PAYLOAD, null)

      val taskList = mutableListOf<JSONObject>()
      if (!rawPayload.isNullOrBlank()) {
        try {
          val payload = JSONObject(rawPayload)
          val tasks = payload.optJSONArray("tasks") ?: JSONArray()
          for (i in 0 until tasks.length()) {
            tasks.optJSONObject(i)?.let { taskList.add(it) }
          }
        } catch (_: Exception) {
          // Fall back to empty state
        }
      }

      // Sort pending tasks first, then completed, preserving order
      val sortedTasks = taskList.sortedWith(
        compareBy<JSONObject> { it.optString("status") == "completed" }
          .thenBy { it.optInt("order", 0) },
      )

      val pendingCount = sortedTasks.count { it.optString("status") != "completed" }
      val doneCount = sortedTasks.count { it.optString("status") == "completed" }
      val badgeText = when {
        sortedTasks.isEmpty() -> "No tasks"
        pendingCount == 0 -> "All done!"
        else -> "$pendingCount left"
      }
      views.setTextViewText(R.id.widget_pending_badge, badgeText)
      views.setTextViewText(R.id.widget_done_badge, "✓ $doneCount done")

      // Header links to Today's Plan, Quick Focus starts Pomodoro full-screen immediately
      views.setOnClickPendingIntent(
        R.id.widget_header_area,
        buildDeepLinkIntent(context, "studypartner://accountability", 50),
      )

      val firstPendingId = sortedTasks.firstOrNull { it.optString("status") != "completed" }?.optString("id")
      val quickFocusUri = if (!firstPendingId.isNullOrBlank()) {
        "studypartner://pomodoro?taskId=\${Uri.encode(firstPendingId)}&autoStart=1&fullScreen=1"
      } else {
        "studypartner://pomodoro?autoStart=1&fullScreen=1"
      }
      views.setOnClickPendingIntent(
        R.id.widget_quick_focus_btn,
        buildDeepLinkIntent(context, quickFocusUri, 51),
      )
      views.setOnClickPendingIntent(
        R.id.widget_empty_focus_btn,
        buildDeepLinkIntent(context, quickFocusUri, 52),
      )
      views.setOnClickPendingIntent(
        R.id.widget_empty_state,
        buildDeepLinkIntent(context, "studypartner://accountability", 53),
      )

      if (sortedTasks.isEmpty()) {
        views.setViewVisibility(R.id.widget_empty_state, View.VISIBLE)
      } else {
        views.setViewVisibility(R.id.widget_empty_state, View.GONE)
      }

      val visibleCount = minOf(sortedTasks.size, ROW_IDS.size)
      for (i in ROW_IDS.indices) {
        if (i >= visibleCount) {
          views.setViewVisibility(ROW_IDS[i], View.GONE)
          continue
        }

        val task = sortedTasks[i]
        val taskId = task.optString("id", "")
        val title = task.optString("title", "Study Task")
        val estMins = task.optInt("estimatedMinutes", 25)
        val isCompleted = task.optString("status") == "completed"

        views.setViewVisibility(ROW_IDS[i], View.VISIBLE)
        views.setTextViewText(TITLE_IDS[i], title)
        views.setTextViewText(META_IDS[i], "\${estMins}m")

        if (isCompleted) {
          views.setInt(ROW_IDS[i], "setBackgroundResource", R.drawable.widget_row_done_bg)
          views.setTextViewText(CHECK_IDS[i], "✓")
          views.setInt(CHECK_IDS[i], "setBackgroundResource", R.drawable.widget_check_on)
          views.setInt(
            TITLE_IDS[i],
            "setPaintFlags",
            Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG,
          )
          views.setTextColor(TITLE_IDS[i], 0xFF187958.toInt())
        } else {
          views.setInt(ROW_IDS[i], "setBackgroundResource", R.drawable.widget_row_bg)
          views.setTextViewText(CHECK_IDS[i], "")
          views.setInt(CHECK_IDS[i], "setBackgroundResource", R.drawable.widget_check_off)
          views.setInt(TITLE_IDS[i], "setPaintFlags", Paint.ANTI_ALIAS_FLAG)
          views.setTextColor(TITLE_IDS[i], 0xFF063B54.toInt())
        }

        views.setOnClickPendingIntent(
          CHECK_IDS[i],
          buildToggleIntent(context, taskId, !isCompleted, 100 + i),
        )

        val focusUri =
          "studypartner://pomodoro?taskId=\${Uri.encode(taskId)}&autoStart=1&fullScreen=1"
        val focusPending = buildDeepLinkIntent(context, focusUri, 200 + i)
        views.setOnClickPendingIntent(TITLE_IDS[i], focusPending)
        views.setOnClickPendingIntent(PLAY_IDS[i], focusPending)
      }

      return views
    }
  }
}
`;

const XML_STRINGS = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="todo_widget_name">Today\\'s To-Do &amp; Focus</string>
  <string name="todo_widget_description">Top tasks from today\\'s plan with instant Full-Screen Pomodoro launch.</string>
</resources>
`;

const XML_WIDGET_INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:description="@string/todo_widget_description"
  android:initialLayout="@layout/todo_widget_layout"
  android:minWidth="250dp"
  android:minHeight="130dp"
  android:minResizeWidth="220dp"
  android:minResizeHeight="110dp"
  android:targetCellWidth="4"
  android:targetCellHeight="3"
  android:resizeMode="horizontal|vertical"
  android:updatePeriodMillis="1800000"
  android:widgetCategory="home_screen" />
`;

const DRAWABLE_WIDGET_BG = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item>
    <shape android:shape="rectangle">
      <solid android:color="#1A042232" />
      <corners android:radius="22dp" />
    </shape>
  </item>
  <item android:left="0dp" android:top="0dp" android:right="2dp" android:bottom="3dp">
    <shape android:shape="rectangle">
      <solid android:color="#FFFDF4" />
      <corners android:radius="20dp" />
    </shape>
  </item>
  <item android:left="1.5dp" android:top="1.5dp" android:right="2dp" android:bottom="3dp">
    <shape android:shape="rectangle">
      <solid android:color="#FFEFC4" />
      <corners android:radius="20dp" />
      <stroke android:width="1dp" android:color="#4D8DBA" />
    </shape>
  </item>
</layer-list>
`;

const DRAWABLE_ROW_BG = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:left="2dp" android:top="2dp" android:right="0dp" android:bottom="0dp">
    <shape android:shape="rectangle">
      <solid android:color="#D2BC82" />
      <corners android:radius="13dp" />
    </shape>
  </item>
  <item android:left="0dp" android:top="0dp" android:right="2dp" android:bottom="2.5dp">
    <shape android:shape="rectangle">
      <solid android:color="#FFFDF4" />
      <corners android:radius="13dp" />
    </shape>
  </item>
  <item android:left="1.5dp" android:top="1.5dp" android:right="2dp" android:bottom="2.5dp">
    <shape android:shape="rectangle">
      <solid android:color="#FFF6DC" />
      <corners android:radius="12dp" />
      <stroke android:width="0.75dp" android:color="#26063B54" />
    </shape>
  </item>
</layer-list>
`;

const DRAWABLE_ROW_DONE_BG = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:left="2dp" android:top="2dp" android:right="0dp" android:bottom="0dp">
    <shape android:shape="rectangle">
      <solid android:color="#98C4AE" />
      <corners android:radius="13dp" />
    </shape>
  </item>
  <item android:left="0dp" android:top="0dp" android:right="2dp" android:bottom="2.5dp">
    <shape android:shape="rectangle">
      <solid android:color="#FFFFFF" />
      <corners android:radius="13dp" />
    </shape>
  </item>
  <item android:left="1.5dp" android:top="1.5dp" android:right="2dp" android:bottom="2.5dp">
    <shape android:shape="rectangle">
      <solid android:color="#EAF6F0" />
      <corners android:radius="12dp" />
      <stroke android:width="0.75dp" android:color="#33187958" />
    </shape>
  </item>
</layer-list>
`;

const DRAWABLE_PILL_BG = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:left="1.5dp" android:top="1.5dp" android:right="0dp" android:bottom="0dp">
    <shape android:shape="rectangle">
      <solid android:color="#D2BC82" />
      <corners android:radius="999dp" />
    </shape>
  </item>
  <item android:left="0dp" android:top="0dp" android:right="1.5dp" android:bottom="2dp">
    <shape android:shape="rectangle">
      <solid android:color="#FFF6DC" />
      <corners android:radius="999dp" />
      <stroke android:width="0.75dp" android:color="#26063B54" />
    </shape>
  </item>
</layer-list>
`;

const DRAWABLE_DONE_PILL_BG = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:left="1.5dp" android:top="1.5dp" android:right="0dp" android:bottom="0dp">
    <shape android:shape="rectangle">
      <solid android:color="#98C4AE" />
      <corners android:radius="999dp" />
    </shape>
  </item>
  <item android:left="0dp" android:top="0dp" android:right="1.5dp" android:bottom="2dp">
    <shape android:shape="rectangle">
      <solid android:color="#EAF6F0" />
      <corners android:radius="999dp" />
      <stroke android:width="0.75dp" android:color="#33187958" />
    </shape>
  </item>
</layer-list>
`;

const DRAWABLE_PLAY_BG = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:left="1.5dp" android:top="1.5dp" android:right="0dp" android:bottom="0dp">
    <shape android:shape="rectangle">
      <solid android:color="#042232" />
      <corners android:radius="10dp" />
    </shape>
  </item>
  <item android:left="0dp" android:top="0dp" android:right="1.5dp" android:bottom="2dp">
    <shape android:shape="rectangle">
      <solid android:color="#086288" />
      <corners android:radius="10dp" />
      <stroke android:width="0.75dp" android:color="#4D8DBA" />
    </shape>
  </item>
</layer-list>
`;

const DRAWABLE_STAR_BEIGE = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="20dp"
  android:height="20dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#E2CA8E"
    android:strokeColor="#9E086288"
    android:strokeWidth="1.2"
    android:pathData="M12,2L14.9,8.6L22,9.3L16.6,14L18.2,21L12,17.3L5.8,21L7.4,14L2,9.3L9.1,8.6Z" />
</vector>
`;

const DRAWABLE_STAR_BLUE = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="18dp"
  android:height="18dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#66086288"
    android:pathData="M12,2L14.9,8.6L22,9.3L16.6,14L18.2,21L12,17.3L5.8,21L7.4,14L2,9.3L9.1,8.6Z" />
</vector>
`;

const DRAWABLE_SPARKLE_BLUE = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="18dp"
  android:height="18dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#884D8DBA"
    android:pathData="M12,2L13.8,8.2L20,10L13.8,11.8L12,18L10.2,11.8L4,10L10.2,8.2Z" />
</vector>
`;

const DRAWABLE_CHECK_OFF = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
  <solid android:color="#FFFDF5" />
  <stroke android:width="2dp" android:color="#086288" />
</shape>
`;

const DRAWABLE_CHECK_ON = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
  <solid android:color="#187958" />
</shape>
`;

function buildTaskRowXml(index) {
  return `
    <LinearLayout
      android:id="@+id/widget_row_${index}"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:layout_marginTop="6dp"
      android:background="@drawable/widget_row_bg"
      android:gravity="center_vertical"
      android:orientation="horizontal"
      android:paddingLeft="10dp"
      android:paddingRight="10dp"
      android:paddingTop="7dp"
      android:paddingBottom="7dp"
      android:visibility="gone">

      <TextView
        android:id="@+id/widget_check_${index}"
        android:layout_width="22dp"
        android:layout_height="22dp"
        android:background="@drawable/widget_check_off"
        android:gravity="center"
        android:text=""
        android:textColor="#FFFFFF"
        android:textSize="12sp"
        android:textStyle="bold" />

      <TextView
        android:id="@+id/widget_title_${index}"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginStart="9dp"
        android:layout_weight="1"
        android:ellipsize="end"
        android:maxLines="1"
        android:text="Study Task"
        android:textColor="#063B54"
        android:textSize="13sp"
        android:textStyle="bold" />

      <TextView
        android:id="@+id/widget_meta_${index}"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginLeft="6dp"
        android:layout_marginRight="6dp"
        android:text="25m"
        android:textColor="#2E5E76"
        android:textSize="11sp"
        android:textStyle="bold" />

      <TextView
        android:id="@+id/widget_play_${index}"
        android:layout_width="28dp"
        android:layout_height="26dp"
        android:background="@drawable/widget_play_bg"
        android:gravity="center"
        android:text="▶"
        android:textColor="#FFEFC4"
        android:textSize="11sp"
        android:textStyle="bold" />
    </LinearLayout>`;
}

const XML_WIDGET_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/widget_bg">

  <!-- Background Blue & Beige Starry Accent Layer -->
  <ImageView
    android:layout_width="20dp"
    android:layout_height="20dp"
    android:layout_gravity="top|start"
    android:layout_marginStart="6dp"
    android:layout_marginTop="4dp"
    android:src="@drawable/widget_star_beige" />

  <ImageView
    android:layout_width="16dp"
    android:layout_height="16dp"
    android:layout_gravity="top|center_horizontal"
    android:layout_marginTop="4dp"
    android:src="@drawable/widget_star_blue" />

  <ImageView
    android:layout_width="18dp"
    android:layout_height="18dp"
    android:layout_gravity="top|end"
    android:layout_marginEnd="6dp"
    android:layout_marginTop="28dp"
    android:src="@drawable/widget_sparkle_blue" />

  <ImageView
    android:layout_width="18dp"
    android:layout_height="18dp"
    android:layout_gravity="center_vertical|start"
    android:layout_marginStart="4dp"
    android:src="@drawable/widget_sparkle_blue" />

  <ImageView
    android:layout_width="20dp"
    android:layout_height="20dp"
    android:layout_gravity="bottom|start"
    android:layout_marginStart="14dp"
    android:layout_marginBottom="6dp"
    android:src="@drawable/widget_star_blue" />

  <ImageView
    android:layout_width="22dp"
    android:layout_height="22dp"
    android:layout_gravity="bottom|center_horizontal"
    android:layout_marginBottom="4dp"
    android:src="@drawable/widget_star_beige" />

  <ImageView
    android:layout_width="18dp"
    android:layout_height="18dp"
    android:layout_gravity="bottom|end"
    android:layout_marginEnd="10dp"
    android:layout_marginBottom="8dp"
    android:src="@drawable/widget_star_beige" />

  <!-- Interactive Foreground Content -->
  <LinearLayout
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:gravity="center_vertical"
      android:orientation="horizontal">

      <LinearLayout
        android:id="@+id/widget_header_area"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
          android:layout_width="wrap_content"
          android:layout_height="wrap_content"
          android:text="Today's To-Do"
          android:textColor="#086288"
          android:textSize="13sp"
          android:textStyle="bold" />

        <TextView
          android:id="@+id/widget_pending_badge"
          android:layout_width="wrap_content"
          android:layout_height="wrap_content"
          android:layout_marginStart="5dp"
          android:background="@drawable/widget_pill_bg"
          android:paddingLeft="8dp"
          android:paddingRight="8dp"
          android:paddingTop="3dp"
          android:paddingBottom="3dp"
          android:text="0 left"
          android:textColor="#064B68"
          android:textSize="10sp"
          android:textStyle="bold" />

        <TextView
          android:id="@+id/widget_done_badge"
          android:layout_width="wrap_content"
          android:layout_height="wrap_content"
          android:layout_marginStart="4dp"
          android:background="@drawable/widget_done_pill_bg"
          android:paddingLeft="8dp"
          android:paddingRight="8dp"
          android:paddingTop="3dp"
          android:paddingBottom="3dp"
          android:text="✓ 0 done"
          android:textColor="#187958"
          android:textSize="10sp"
          android:textStyle="bold" />
      </LinearLayout>

      <TextView
        android:id="@+id/widget_quick_focus_btn"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_play_bg"
        android:paddingLeft="10dp"
        android:paddingRight="10dp"
        android:paddingTop="5dp"
        android:paddingBottom="6dp"
        android:text="Focus ▶"
        android:textColor="#FFEFC4"
        android:textSize="11sp"
        android:textStyle="bold" />
    </LinearLayout>

    ${buildTaskRowXml(0)}
    ${buildTaskRowXml(1)}
    ${buildTaskRowXml(2)}
    ${buildTaskRowXml(3)}

    <LinearLayout
      android:id="@+id/widget_empty_state"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:layout_marginTop="10dp"
      android:background="@drawable/widget_row_bg"
      android:gravity="center"
      android:orientation="vertical"
      android:padding="12dp"
      android:visibility="visible">

      <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="No pending tasks yet — tap to plan today"
        android:textColor="#2E5E76"
        android:textSize="12sp"
        android:textStyle="bold" />

      <TextView
        android:id="@+id/widget_empty_focus_btn"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:background="@drawable/widget_play_bg"
        android:paddingLeft="12dp"
        android:paddingRight="12dp"
        android:paddingTop="6dp"
        android:paddingBottom="6dp"
        android:text="Start Full-Screen Focus ▶"
        android:textColor="#FFEFC4"
        android:textSize="11sp"
        android:textStyle="bold" />
    </LinearLayout>
  </LinearLayout>
</FrameLayout>
`;

function withTodoWidgetManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) return cfg;

    app.receiver = app.receiver || [];
    const existing = app.receiver.find(
      (r) => r.$?.['android:name'] === WIDGET_PROVIDER_FQN,
    );
    if (!existing) {
      app.receiver.push({
        $: {
          'android:name': WIDGET_PROVIDER_FQN,
          'android:exported': 'true',
          'android:label': '@string/todo_widget_name',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': ACTION_TOGGLE_TASK } },
              { $: { 'android:name': ACTION_REFRESH_WIDGET } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/todo_widget_info',
            },
          },
        ],
      });
    }
    return cfg;
  });
}

function withTodoWidgetMainApplication(config) {
  return withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    const importLine = `import ${WIDGET_PACKAGE}.TodoWidgetPackage`;
    if (!contents.includes(importLine)) {
      contents = contents.replace(
        'import expo.modules.ExpoReactHostFactory',
        `import expo.modules.ExpoReactHostFactory\n${importLine}`,
      );
    }

    if (!contents.includes('add(TodoWidgetPackage())')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(TodoWidgetPackage())',
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

function withTodoWidgetFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const appPkg = cfg.android?.package || 'com.studypartner.app';
      const mainDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main');
      const widgetJavaDir = path.join(mainDir, 'java', 'com', 'studypartner', 'app', 'widget');
      const resDir = path.join(mainDir, 'res');

      writeFileIfChanged(path.join(widgetJavaDir, 'TodoWidgetPackage.kt'), TODO_WIDGET_PACKAGE_KT);
      writeFileIfChanged(path.join(widgetJavaDir, 'TodoWidgetModule.kt'), TODO_WIDGET_MODULE_KT);
      writeFileIfChanged(
        path.join(widgetJavaDir, 'TodoWidgetProvider.kt'),
        TODO_WIDGET_PROVIDER_KT.replace('__APP_R_PACKAGE__', appPkg),
      );

      writeFileIfChanged(path.join(resDir, 'values', 'widget_strings.xml'), XML_STRINGS);
      writeFileIfChanged(path.join(resDir, 'xml', 'todo_widget_info.xml'), XML_WIDGET_INFO);
      writeFileIfChanged(path.join(resDir, 'layout', 'todo_widget_layout.xml'), XML_WIDGET_LAYOUT);

      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_bg.xml'), DRAWABLE_WIDGET_BG);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_row_bg.xml'), DRAWABLE_ROW_BG);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_row_done_bg.xml'), DRAWABLE_ROW_DONE_BG);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_pill_bg.xml'), DRAWABLE_PILL_BG);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_done_pill_bg.xml'), DRAWABLE_DONE_PILL_BG);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_play_bg.xml'), DRAWABLE_PLAY_BG);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_star_beige.xml'), DRAWABLE_STAR_BEIGE);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_star_blue.xml'), DRAWABLE_STAR_BLUE);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_sparkle_blue.xml'), DRAWABLE_SPARKLE_BLUE);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_check_off.xml'), DRAWABLE_CHECK_OFF);
      writeFileIfChanged(path.join(resDir, 'drawable', 'widget_check_on.xml'), DRAWABLE_CHECK_ON);

      return cfg;
    },
  ]);
}

module.exports = function withTodoWidget(config) {
  config = withTodoWidgetManifest(config);
  config = withTodoWidgetMainApplication(config);
  config = withTodoWidgetFiles(config);
  return config;
};
