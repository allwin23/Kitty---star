package com.studypartner.timer23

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

            prefs.edit()
                .putString(KEY_PAYLOAD, payload.toString())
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
                    // App-side query refetch syncs on resume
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
        const val PREFS_NAME = "Timer23TodoWidget"
        const val KEY_PAYLOAD = "widget_payload_json"
        const val ACTION_TOGGLE_TASK = "com.studypartner.timer23.ACTION_TOGGLE_TASK"
        const val ACTION_REFRESH = "com.studypartner.timer23.ACTION_REFRESH_WIDGET"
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
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString), context, MainActivity::class.java).apply {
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
                }
            }

            val sortedTasks = taskList.sortedWith(
                compareBy<JSONObject> { it.optString("status") == "completed" }
                    .thenBy { it.optInt("order", 0) },
            )

            val pendingCount = sortedTasks.count { it.optString("status") != "completed" }
            val badgeText = when {
                sortedTasks.isEmpty() -> "No tasks"
                pendingCount == 0 -> "All done!"
                else -> "$pendingCount left"
            }
            views.setTextViewText(R.id.widget_pending_badge, badgeText)

            views.setOnClickPendingIntent(
                R.id.widget_header_area,
                buildDeepLinkIntent(context, "timer23://accountability", 50),
            )

            val firstPendingId = sortedTasks.firstOrNull { it.optString("status") != "completed" }?.optString("id")
            val quickFocusUri = if (!firstPendingId.isNullOrBlank()) {
                "timer23://pomodoro?taskId=${Uri.encode(firstPendingId)}&autoStart=1&fullScreen=1"
            } else {
                "timer23://pomodoro?autoStart=1&fullScreen=1"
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
                buildDeepLinkIntent(context, "timer23://accountability", 53),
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
                views.setTextViewText(META_IDS[i], "${estMins}m")

                if (isCompleted) {
                    views.setTextViewText(CHECK_IDS[i], "✓")
                    views.setInt(CHECK_IDS[i], "setBackgroundResource", R.drawable.widget_check_on)
                    views.setInt(
                        TITLE_IDS[i],
                        "setPaintFlags",
                        Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG,
                    )
                    views.setTextColor(TITLE_IDS[i], 0xFF5D8296.toInt())
                } else {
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
                    "timer23://pomodoro?taskId=${Uri.encode(taskId)}&autoStart=1&fullScreen=1"
                val focusPending = buildDeepLinkIntent(context, focusUri, 200 + i)
                views.setOnClickPendingIntent(TITLE_IDS[i], focusPending)
                views.setOnClickPendingIntent(PLAY_IDS[i], focusPending)
            }

            return views
        }
    }
}
