package com.example.model

import android.net.Uri

enum class FileCategory {
    APP,
    PHOTO,
    VIDEO,
    AUDIO,
    DOCUMENT,
    OTHER
}

data class ShareFileItem(
    val id: String,
    val name: String,
    val size: Long,
    val mimeType: String,
    val uri: Uri? = null,
    val uriString: String = "",
    val filePath: String? = null,
    val packageName: String? = null,
    val category: FileCategory = FileCategory.OTHER,
    val dateModified: Long = System.currentTimeMillis()
) {
    val formattedSize: String
        get() = formatBytes(size)

    companion object {
        fun formatBytes(bytes: Long): String {
            if (bytes <= 0) return "0 B"
            val units = arrayOf("B", "KB", "MB", "GB", "TB")
            val digitGroups = (Math.log10(bytes.toDouble()) / Math.log10(1024.0)).toInt().coerceIn(0, units.size - 1)
            val value = bytes / Math.pow(1024.0, digitGroups.toDouble())
            return "%.1f %s".format(value, units[digitGroups])
        }
    }
}

data class DiscoveredPeer(
    val id: String,
    val name: String,
    val protocol: com.example.engine.ShareProtocol = com.example.engine.ShareProtocol.DIRECT,
    val signalDbm: Int = -50,
    val isWifiDirect: Boolean = true
)

enum class TransferStatus {
    PENDING,
    CONNECTING,
    TRANSFERRING,
    COMPLETED,
    PAUSED,
    FAILED,
    CANCELLED
}

data class TransferRecord(
    val id: String,
    val fileName: String,
    val fileSize: Long,
    val bytesTransferred: Long = 0,
    val isOutgoing: Boolean, // true for sent, false for received
    val status: TransferStatus = TransferStatus.PENDING,
    val speedBps: Long = 0,
    val localUri: Uri? = null,
    val localFilePath: String? = null,
    val mimeType: String = "*/*",
    val timestamp: Long = System.currentTimeMillis(),
    val errorMessage: String? = null
) {
    val progress: Float
        get() = if (fileSize > 0) (bytesTransferred.toFloat() / fileSize).coerceIn(0f, 1f) else 0f

    val formattedSpeed: String
        get() {
            val mbps = speedBps.toDouble() / (1024 * 1024)
            return if (mbps >= 1.0) "%.1f MB/s".format(mbps) else "%.0f KB/s".format(speedBps.toDouble() / 1024)
        }

    val formattedSize: String
        get() = ShareFileItem.formatBytes(fileSize)

    val formattedTransferred: String
        get() = ShareFileItem.formatBytes(bytesTransferred)
}

data class PeerDevice(
    val id: String,
    val name: String,
    val ipAddress: String,
    val port: Int = 8888,
    val deviceType: String = "Android", // "Android", "iOS", "PC", "Zapya/SHAREit"
    val avatarSeed: Int = 0
)

enum class ScreenType {
    HOME,
    FILE_SELECTOR,
    RECEIVE_RADAR,
    SEND_RADAR,
    TRANSFER_PROGRESS,
    WEB_SHARE_IOS,
    HISTORY,
    QR_SCANNER
}
