package com.example.client

import android.content.Context
import android.os.Environment
import android.os.StatFs
import com.example.model.PeerDevice
import com.example.model.ShareFileItem
import com.example.model.TransferRecord
import com.example.model.TransferStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okio.BufferedSink
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

class TransferSender(
    private val context: Context,
    private val onTransferUpdate: (TransferRecord) -> Unit
) {
    private val okHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(180, TimeUnit.SECONDS)
        .writeTimeout(180, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    fun selectAdaptiveBufferSize(fileSize: Long): Int = when {
        fileSize >= 50L * 1024 * 1024 -> 512 * 1024
        fileSize >= 5L * 1024 * 1024 -> 256 * 1024
        else -> 64 * 1024
    }

    fun hasSufficientLocalSpace(requiredBytes: Long): Boolean {
        return try {
            val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
            val stat = StatFs(dir.absolutePath)
            stat.availableBytes >= Math.min(requiredBytes, 10L * 1024 * 1024)
        } catch (_: Exception) {
            true
        }
    }

    private fun openInputStream(file: ShareFileItem): InputStream? {
        return when {
            file.filePath != null -> FileInputStream(File(file.filePath))
            file.uri != null -> context.contentResolver.openInputStream(file.uri)
            else -> null
        }
    }

    private fun computeSha256(file: ShareFileItem): String? {
        return try {
            val digest = MessageDigest.getInstance("SHA-256")
            val buffer = ByteArray(selectAdaptiveBufferSize(file.size))
            openInputStream(file)?.use { stream ->
                var read: Int
                while (stream.read(buffer).also { read = it } != -1) {
                    digest.update(buffer, 0, read)
                }
            } ?: return null
            digest.digest().joinToString("") { "%02x".format(it) }
        } catch (_: Exception) {
            null
        }
    }

    suspend fun discoverPeers(baseSubnet: String, currentIp: String): List<PeerDevice> = withContext(Dispatchers.IO) {
        val detected = mutableListOf<PeerDevice>()
        val prefix = if (baseSubnet.endsWith(".")) baseSubnet else "$baseSubnet."
        val ports = intArrayOf(8888, 8080, 7777)

        for (lastOctet in 1..254) {
            if (!isActive) break
            val ip = "$prefix$lastOctet"
            if (ip == currentIp) continue

            for (port in ports) {
                try {
                    val socket = Socket()
                    socket.connect(InetSocketAddress(ip, port), 60)
                    socket.close()

                    val peer = pingPeer(ip, port)
                    if (peer != null) {
                        detected.add(peer)
                    }
                    break
                } catch (_: Exception) {}
            }
        }
        detected
    }

    suspend fun pingPeer(ip: String, port: Int = 8888): PeerDevice? = withContext(Dispatchers.IO) {
        try {
            val req = Request.Builder()
                .url("http://$ip:$port/api/status")
                .get()
                .build()
            val resp = okHttpClient.newCall(req).execute()
            if (resp.isSuccessful) {
                val body = resp.body?.string() ?: ""
                var name = "GharbShare Device"
                if (body.contains("\"device\":\"")) {
                    name = body.substringAfter("\"device\":\"").substringBefore("\"")
                }
                return@withContext PeerDevice(
                    id = "$ip:$port",
                    name = name,
                    ipAddress = ip,
                    port = port,
                    deviceType = "GharbShare / SHAREit P2P"
                )
            }
        } catch (_: Exception) {}
        null
    }

    suspend fun sendFiles(
        peer: PeerDevice,
        files: List<ShareFileItem>,
        onAllCompleted: () -> Unit
    ) = withContext(Dispatchers.IO) {
        for (file in files) {
            if (!isActive) break
            var record = TransferRecord(
                id = "send_${file.id}_${System.currentTimeMillis()}",
                fileName = file.name,
                fileSize = file.size,
                bytesTransferred = 0,
                isOutgoing = true,
                status = TransferStatus.CONNECTING,
                mimeType = file.mimeType
            )
            onTransferUpdate(record)

            if (!hasSufficientLocalSpace(file.size)) {
                onTransferUpdate(
                    record.copy(
                        status = TransferStatus.FAILED,
                        errorMessage = "Insufficient local buffer space for large transfer"
                    )
                )
                continue
            }

            val fileSha256 = computeSha256(file)
            val bufferSize = selectAdaptiveBufferSize(file.size)
            val encodedName = URLEncoder.encode(file.name, "UTF-8")
            val url = "http://${peer.ipAddress}:${peer.port}/upload"

            var succeeded = false
            var lastError: String? = null
            val maxRetries = 3

            for (attempt in 1..maxRetries) {
                if (!isActive || succeeded) break
                try {
                    val body = object : RequestBody() {
                        override fun contentType() =
                            (file.mimeType.ifEmpty { "application/octet-stream" }).toMediaTypeOrNull()

                        override fun contentLength() = file.size

                        override fun writeTo(sink: BufferedSink) {
                            val inputStream = openInputStream(file)
                                ?: throw Exception("Cannot open file: ${file.name}")

                            val buffer = ByteArray(bufferSize)
                            var bytesSent = 0L
                            var lastTime = System.currentTimeMillis()
                            var lastBytes = 0L

                            inputStream.use { inStream ->
                                var read: Int
                                while (inStream.read(buffer).also { read = it } != -1) {
                                    sink.write(buffer, 0, read)
                                    bytesSent += read

                                    val now = System.currentTimeMillis()
                                    val delta = now - lastTime
                                    if (delta >= 350) {
                                        val speed = ((bytesSent - lastBytes) * 1000) / delta
                                        record = record.copy(
                                            bytesTransferred = bytesSent,
                                            speedBps = speed,
                                            status = TransferStatus.TRANSFERRING
                                        )
                                        onTransferUpdate(record)
                                        lastTime = now
                                        lastBytes = bytesSent
                                    }
                                }
                                sink.flush()
                            }
                        }
                    }

                    val requestBuilder = Request.Builder()
                        .url(url)
                        .addHeader("X-Filename", encodedName)
                        .addHeader("X-Chunk-Size", bufferSize.toString())
                    if (!fileSha256.isNullOrBlank()) {
                        requestBuilder.addHeader("X-File-Sha256", fileSha256)
                    }

                    val response = okHttpClient.newCall(requestBuilder.post(body).build()).execute()
                    if (response.isSuccessful) {
                        val respBody = response.body?.string() ?: ""
                        if (!fileSha256.isNullOrBlank() && respBody.contains("\"verified\":false")) {
                            lastError = "Checksum mismatch on attempt $attempt"
                        } else {
                            succeeded = true
                            onTransferUpdate(
                                record.copy(
                                    bytesTransferred = file.size,
                                    status = TransferStatus.COMPLETED,
                                    speedBps = 0
                                )
                            )
                        }
                    } else {
                        lastError = "Server returned code: ${response.code}"
                    }
                } catch (e: Exception) {
                    lastError = e.localizedMessage ?: "Transfer error"
                }

                if (!succeeded && attempt < maxRetries) {
                    delay(450L * attempt)
                }
            }

            if (!succeeded) {
                onTransferUpdate(
                    record.copy(
                        status = TransferStatus.FAILED,
                        errorMessage = lastError ?: "Transfer failed after $maxRetries retries"
                    )
                )
            }
        }
        onAllCompleted()
    }
}
