package com.example.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.example.MainActivity
import com.example.R

class TransferForegroundService : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action
        if (action == ACTION_STOP) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        val fileName = intent?.getStringExtra(EXTRA_FILE_NAME) ?: "File Transfer"
        val speed = intent?.getStringExtra(EXTRA_SPEED) ?: "0 KB/s"
        val progress = intent?.getIntExtra(EXTRA_PROGRESS, 0) ?: 0
        val isPaused = intent?.getBooleanExtra(EXTRA_PAUSED, false) ?: false

        val notification = buildNotification(fileName, speed, progress, isPaused)
        startForeground(NOTIFICATION_ID, notification)

        return START_NOT_STICKY
    }

    private fun buildNotification(
        fileName: String,
        speed: String,
        progress: Int,
        isPaused: Boolean
    ) = NotificationCompat.Builder(this, CHANNEL_ID)
        .setContentTitle(if (isPaused) "النقل متوقف مؤقتاً: $fileName" else "جاري النقل: $fileName")
        .setContentText(if (isPaused) "إعادة التقرير متوقفة • $progress%" else "السرعة: $speed • $progress%")
        .setSmallIcon(android.R.drawable.stat_sys_upload)
        .setOngoing(true)
        .setProgress(100, progress, false)
        .setContentIntent(createPendingIntent())
        .build()

    private fun createPendingIntent(): PendingIntent {
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "SuperShare Transfer Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows active SuperShare transfer progress and speed"
            }
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
        }
    }

    companion object {
        const val NOTIFICATION_ID = 1001
        const val CHANNEL_ID = "supershare_transfer_channel"
        const val ACTION_START = "ACTION_START_TRANSFER"
        const val ACTION_STOP = "ACTION_STOP_TRANSFER"

        const val EXTRA_FILE_NAME = "extra_file_name"
        const val EXTRA_SPEED = "extra_speed"
        const val EXTRA_PROGRESS = "extra_progress"
        const val EXTRA_PAUSED = "extra_paused"

        fun startOrUpdate(
            context: Context,
            fileName: String,
            speed: String,
            progress: Int,
            isPaused: Boolean = false
        ) {
            val intent = Intent(context, TransferForegroundService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_FILE_NAME, fileName)
                putExtra(EXTRA_SPEED, speed)
                putExtra(EXTRA_PROGRESS, progress)
                putExtra(EXTRA_PAUSED, isPaused)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            val intent = Intent(context, TransferForegroundService::class.java).apply {
                action = ACTION_STOP
            }
            context.startService(intent)
        }
    }
}
