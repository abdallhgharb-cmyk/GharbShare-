package com.example.server

import android.content.Context
import android.net.Uri
import com.example.data.MediaRepository
import com.example.model.ShareFileItem
import com.example.model.TransferRecord
import com.example.model.TransferStatus
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.nio.charset.StandardCharsets

class TransferServer(
    private val context: Context,
    private val mediaRepository: MediaRepository,
    private val port: Int = 8888,
    private val onServerState: (Boolean, String?) -> Unit = { _, _ -> },
    private val onTransferUpdate: (TransferRecord) -> Unit
) {
    private var serverSocket: ServerSocket? = null
    private var serverJob: Job? = null
    private val serverScope = CoroutineScope(Dispatchers.IO)

    @Volatile
    var isRunning = false
        private set

    private val sharedFiles = mutableListOf<ShareFileItem>()

    fun setSharedFiles(files: List<ShareFileItem>) {
        synchronized(sharedFiles) {
            sharedFiles.clear()
            sharedFiles.addAll(files)
        }
    }

    fun start(deviceName: String) {
        if (serverJob?.isActive == true || isRunning) return
        serverJob = serverScope.launch {
            var startupError: String? = null
            try {
                val socket = ServerSocket().apply {
                    reuseAddress = true
                    bind(InetSocketAddress(port))
                }
                serverSocket = socket
                isRunning = true
                onServerState(true, null)

                while (isActive && isRunning) {
                    try {
                        val clientSocket = socket.accept()
                        serverScope.launch {
                            handleClient(clientSocket, deviceName)
                        }
                    } catch (e: Exception) {
                        if (isRunning) startupError = e.localizedMessage
                        break
                    }
                }
            } catch (e: Exception) {
                startupError = e.localizedMessage ?: "تعذر تشغيل خادم الاستقبال على المنفذ $port"
            } finally {
                isRunning = false
                try { serverSocket?.close() } catch (_: Exception) {}
                serverSocket = null
                onServerState(false, startupError)
            }
        }
    }

    fun stop() {
        isRunning = false
        try {
            serverSocket?.close()
        } catch (_: Exception) {}
        serverSocket = null
        serverJob?.cancel()
        serverJob = null
        onServerState(false, null)
    }

    private suspend fun handleClient(socket: Socket, deviceName: String) = withContext(Dispatchers.IO) {
        try {
            socket.use { s ->
                val input = BufferedInputStream(s.getInputStream())
                val output = BufferedOutputStream(s.getOutputStream())

                val requestLine = readLine(input) ?: return@use
                val parts = requestLine.split(" ")
                if (parts.size < 2) return@use

                val method = parts[0].uppercase()
                val path = parts[1]

                val headers = mutableMapOf<String, String>()
                while (true) {
                    val line = readLine(input) ?: break
                    if (line.isEmpty()) break
                    val colonIdx = line.indexOf(':')
                    if (colonIdx != -1) {
                        headers[line.substring(0, colonIdx).trim().lowercase()] = line.substring(colonIdx + 1).trim()
                    }
                }

                when {
                    method == "GET" && (path == "/" || path.startsWith("/?")) -> {
                        val currentFiles = synchronized(sharedFiles) { sharedFiles.toList() }
                        val html = WebShareHtml.generateHtml(deviceName, currentFiles)
                        val bytes = html.toByteArray(StandardCharsets.UTF_8)
                        writeHttpResponse(output, 200, "OK", "text/html; charset=utf-8", bytes.size.toLong())
                        output.write(bytes)
                        output.flush()
                    }
                    method == "GET" && path.startsWith("/api/status") -> {
                        val json = """{"status":"ok","device":"${escapeJson(deviceName)}","port":$port}"""
                        val bytes = json.toByteArray(StandardCharsets.UTF_8)
                        writeHttpResponse(output, 200, "OK", "application/json", bytes.size.toLong())
                        output.write(bytes)
                        output.flush()
                    }
                    method == "GET" && path.startsWith("/api/files") -> {
                        val currentFiles = synchronized(sharedFiles) { sharedFiles.toList() }
                        val jsonArray = currentFiles.joinToString(",", "[", "]") { f ->
                            """{"id":"${escapeJson(f.id)}","name":"${escapeJson(f.name)}","size":${f.size},"mime":"${escapeJson(f.mimeType)}"}"""
                        }
                        val bytes = jsonArray.toByteArray(StandardCharsets.UTF_8)
                        writeHttpResponse(output, 200, "OK", "application/json", bytes.size.toLong())
                        output.write(bytes)
                        output.flush()
                    }
                    method == "GET" && path.startsWith("/download") -> {
                        handleDownload(path, output)
                    }
                    method == "POST" && (path == "/upload" || path.startsWith("/upload")) -> {
                        handleUpload(headers, input, output)
                    }
                    else -> {
                        val notFound = "Not Found".toByteArray()
                        writeHttpResponse(output, 404, "Not Found", "text/plain", notFound.size.toLong())
                        output.write(notFound)
                        output.flush()
                    }
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun handleDownload(path: String, output: OutputStream) {
        val fileId = extractParam(path, "id") ?: return
        val file = synchronized(sharedFiles) { sharedFiles.find { it.id == fileId } } ?: return

        var record = TransferRecord(
            id = "dl_${file.id}_${System.currentTimeMillis()}",
            fileName = file.name,
            fileSize = file.size,
            bytesTransferred = 0,
            isOutgoing = true,
            status = TransferStatus.TRANSFERRING,
            mimeType = file.mimeType
        )
        onTransferUpdate(record)

        try {
            val inputStream: InputStream? = when {
                file.filePath != null -> FileInputStream(File(file.filePath))
                file.uri != null -> context.contentResolver.openInputStream(file.uri)
                else -> null
            }

            if (inputStream == null) {
                writeHttpResponse(output, 404, "File Not Found", "text/plain", 0)
                output.flush()
                onTransferUpdate(record.copy(status = TransferStatus.FAILED, errorMessage = "File not found"))
                return
            }

            val safeHeaderName = file.name.replace(Regex("[\"\\r\\n]"), "_")
            writeHttpResponse(
                output = output,
                code = 200,
                status = "OK",
                contentType = file.mimeType.ifEmpty { "application/octet-stream" },
                contentLength = file.size,
                extraHeaders = mapOf(
                    "Content-Disposition" to "attachment; filename=\"$safeHeaderName\"",
                    "X-Content-Type-Options" to "nosniff"
                )
            )

            val buffer = ByteArray(64 * 1024)
            var bytesSent = 0L
            var lastTime = System.currentTimeMillis()
            var lastBytes = 0L

            inputStream.use { inStream ->
                var read: Int
                while (inStream.read(buffer).also { read = it } != -1) {
                    output.write(buffer, 0, read)
                    bytesSent += read

                    val now = System.currentTimeMillis()
                    val delta = now - lastTime
                    if (delta >= 500) {
                        val speed = ((bytesSent - lastBytes) * 1000) / delta
                        record = record.copy(bytesTransferred = bytesSent, speedBps = speed)
                        onTransferUpdate(record)
                        lastTime = now
                        lastBytes = bytesSent
                    }
                }
                output.flush()
            }

            onTransferUpdate(record.copy(bytesTransferred = bytesSent, status = TransferStatus.COMPLETED, speedBps = 0))
        } catch (e: Exception) {
            onTransferUpdate(record.copy(status = TransferStatus.FAILED, errorMessage = e.localizedMessage))
        }
    }

    private fun handleUpload(
        headers: Map<String, String>,
        input: InputStream,
        output: OutputStream
    ) {
        val contentLength = headers["content-length"]?.toLongOrNull() ?: -1L
        val contentType = headers["content-type"] ?: ""

        val destDir = mediaRepository.getReceivedDirectory()

        var record = TransferRecord(
            id = "up_${System.currentTimeMillis()}",
            fileName = "Incoming File",
            fileSize = if (contentLength > 0) contentLength else 0,
            bytesTransferred = 0,
            isOutgoing = false,
            status = TransferStatus.TRANSFERRING
        )
        onTransferUpdate(record)

        try {
            if (contentType.contains("multipart/form-data")) {
                val boundary = contentType.substringAfter("boundary=").substringBefore(";").trim().removeSurrounding("\"")
                val finalFile = parseMultipartAndSave(input, boundary, contentLength, destDir) { transferred, total, speed, name ->
                    record = record.copy(
                        fileName = name ?: record.fileName,
                        bytesTransferred = transferred,
                        fileSize = if (total > 0) total else record.fileSize,
                        speedBps = speed
                    )
                    onTransferUpdate(record)
                }
                if (finalFile != null && finalFile.exists()) {
                    onTransferUpdate(record.copy(
                        fileName = finalFile.name,
                        fileSize = finalFile.length(),
                        bytesTransferred = finalFile.length(),
                        localFilePath = finalFile.absolutePath,
                        status = TransferStatus.COMPLETED,
                        speedBps = 0
                    ))
                    val successResp = """{"status":"success","filename":"${escapeJson(finalFile.name)}"}""".toByteArray()
                    writeHttpResponse(output, 200, "OK", "application/json", successResp.size.toLong())
                    output.write(successResp)
                    output.flush()
                } else {
                    throw Exception("Failed to parse multipart file")
                }
            } else {
                val customName = headers["x-filename"]?.let { URLDecoder.decode(it, "UTF-8") } ?: "received_${System.currentTimeMillis()}.bin"
                record = record.copy(fileName = customName)
                onTransferUpdate(record)

                val targetFile = resolveUniqueSafeFile(destDir, customName, "received_${System.currentTimeMillis()}.bin")
                val expectedSha256 = headers["x-file-sha256"]?.trim()?.lowercase()
                val digest = java.security.MessageDigest.getInstance("SHA-256")

                FileOutputStream(targetFile).use { fos ->
                    val buffer = ByteArray(128 * 1024)
                    var transferred = 0L
                    var lastTime = System.currentTimeMillis()
                    var lastBytes = 0L

                    while (transferred < contentLength || contentLength == -1L) {
                        val toRead = if (contentLength > 0) {
                            Math.min(buffer.size.toLong(), contentLength - transferred).toInt()
                        } else buffer.size

                        val read = input.read(buffer, 0, toRead)
                        if (read == -1) break
                        fos.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        transferred += read

                        val now = System.currentTimeMillis()
                        val delta = now - lastTime
                        if (delta >= 500) {
                            val speed = ((transferred - lastBytes) * 1000) / delta
                            record = record.copy(bytesTransferred = transferred, speedBps = speed)
                            onTransferUpdate(record)
                            lastTime = now
                            lastBytes = transferred
                        }
                    }
                    fos.flush()
                }

                val computedSha256 = digest.digest().joinToString("") { "%02x".format(it) }
                val isIntegrityValid = expectedSha256.isNullOrBlank() || expectedSha256 == computedSha256

                if (!isIntegrityValid) {
                    targetFile.delete()
                    onTransferUpdate(
                        record.copy(
                            status = TransferStatus.FAILED,
                            errorMessage = "SHA-256 integrity mismatch"
                        )
                    )
                    val errJson = """{"status":"error","verified":false,"sha256":"$computedSha256"}""".toByteArray()
                    writeHttpResponse(output, 422, "Unprocessable Entity", "application/json", errJson.size.toLong())
                    output.write(errJson)
                    output.flush()
                    return
                }

                onTransferUpdate(record.copy(
                    bytesTransferred = targetFile.length(),
                    localFilePath = targetFile.absolutePath,
                    status = TransferStatus.COMPLETED,
                    speedBps = 0
                ))

                val okJson = """{"status":"ok","verified":true,"sha256":"$computedSha256"}""".toByteArray()
                writeHttpResponse(output, 200, "OK", "application/json", okJson.size.toLong())
                output.write(okJson)
                output.flush()
            }
        } catch (e: Exception) {
            onTransferUpdate(record.copy(status = TransferStatus.FAILED, errorMessage = e.localizedMessage))
            val err = "Error".toByteArray()
            writeHttpResponse(output, 500, "Internal Error", "text/plain", err.size.toLong())
            output.write(err)
            output.flush()
        }
    }

    private fun parseMultipartAndSave(
        input: InputStream,
        boundary: String,
        contentLength: Long,
        destDir: File,
        onProgress: (Long, Long, Long, String?) -> Unit
    ): File? {
        if (boundary.isBlank()) return null

        // Advance past opening boundary line and part headers
        var line: String?
        var fileName = "received_file_${System.currentTimeMillis()}"
        while (true) {
            line = readLine(input) ?: return null
            if (line.isEmpty()) break
            if (line.contains("filename=\"", ignoreCase = true)) {
                val extracted = line.substringAfter("filename=\"").substringBefore("\"")
                if (extracted.isNotEmpty()) {
                    fileName = extracted
                }
            }
        }

        val destFile = resolveUniqueSafeFile(destDir, fileName, "received_file_${System.currentTimeMillis()}")
        val marker = ("\r\n--$boundary").toByteArray(StandardCharsets.US_ASCII)
        val chunkBuf = ByteArray(64 * 1024)
        val carry = ByteArrayOutputStream()

        var totalWritten = 0L
        var lastTime = System.currentTimeMillis()
        var lastBytes = 0L

        FileOutputStream(destFile).use { fos ->
            while (true) {
                val read = input.read(chunkBuf)
                if (read == -1) break

                carry.write(chunkBuf, 0, read)
                val data = carry.toByteArray()
                val markerIdx = indexOfBytes(data, marker)

                if (markerIdx >= 0) {
                    if (markerIdx > 0) {
                        fos.write(data, 0, markerIdx)
                        totalWritten += markerIdx
                    }
                    break
                }

                // Keep a sliding tail of marker.size bytes so split boundaries are never truncated
                val safeFlushLen = data.size - marker.size
                if (safeFlushLen > 0) {
                    fos.write(data, 0, safeFlushLen)
                    totalWritten += safeFlushLen
                    carry.reset()
                    carry.write(data, safeFlushLen, marker.size)
                }

                val now = System.currentTimeMillis()
                val delta = now - lastTime
                if (delta >= 500) {
                    val speed = ((totalWritten - lastBytes) * 1000) / delta
                    onProgress(totalWritten, contentLength, speed, destFile.name)
                    lastTime = now
                    lastBytes = totalWritten
                }
            }

            // Flush any trailing bytes if client closed stream without closing boundary
            val remaining = carry.toByteArray()
            if (remaining.isNotEmpty()) {
                val markerIdx = indexOfBytes(remaining, marker)
                if (markerIdx > 0) {
                    fos.write(remaining, 0, markerIdx)
                } else if (markerIdx < 0) {
                    fos.write(remaining)
                }
            }
            fos.flush()
        }
        return destFile
    }

    private fun resolveUniqueSafeFile(destDir: File, requestedName: String, fallback: String): File {
        val rawLeaf = File(requestedName).name.replace(Regex("[\\r\\n\\u0000]"), "_").ifBlank { fallback }
        val base = rawLeaf.substringBeforeLast('.', rawLeaf)
        val ext = rawLeaf.substringAfterLast('.', "").let { if (it == rawLeaf) "" else ".$it" }

        val canonicalBase = destDir.canonicalPath + File.separator
        var candidate = File(destDir, rawLeaf)
        var suffix = 1
        while (candidate.exists()) {
            candidate = File(destDir, "${base}_$suffix$ext")
            suffix++
        }
        require(candidate.canonicalPath.startsWith(canonicalBase)) {
            "Unsafe target upload path"
        }
        return candidate
    }

    private fun indexOfBytes(haystack: ByteArray, needle: ByteArray): Int {
        if (needle.isEmpty() || haystack.size < needle.size) return -1
        outer@ for (i in 0..(haystack.size - needle.size)) {
            for (j in needle.indices) {
                if (haystack[i + j] != needle[j]) continue@outer
            }
            return i
        }
        return -1
    }

    private fun escapeJson(value: String): String {
        val sb = StringBuilder(value.length + 8)
        for (ch in value) {
            when (ch) {
                '\\' -> sb.append("\\\\")
                '"' -> sb.append("\\\"")
                '\n' -> sb.append("\\n")
                '\r' -> sb.append("\\r")
                '\t' -> sb.append("\\t")
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun writeHttpResponse(
        output: OutputStream,
        code: Int,
        status: String,
        contentType: String,
        contentLength: Long,
        extraHeaders: Map<String, String> = emptyMap()
    ) {
        val sb = StringBuilder()
        sb.append("HTTP/1.1 $code $status\r\n")
        sb.append("Content-Type: $contentType\r\n")
        if (contentLength >= 0) {
            sb.append("Content-Length: $contentLength\r\n")
        }
        sb.append("Access-Control-Allow-Origin: *\r\n")
        sb.append("X-Content-Type-Options: nosniff\r\n")
        sb.append("Connection: close\r\n")
        for ((k, v) in extraHeaders) {
            sb.append("$k: $v\r\n")
        }
        sb.append("\r\n")
        output.write(sb.toString().toByteArray(StandardCharsets.UTF_8))
    }

    private fun readLine(input: InputStream): String? {
        val baos = ByteArrayOutputStream()
        var prev = -1
        while (true) {
            val b = input.read()
            if (b == -1) {
                if (baos.size() == 0) return null
                break
            }
            if (b == '\n'.code && prev == '\r'.code) {
                val bytes = baos.toByteArray()
                return String(bytes, 0, bytes.size - 1, StandardCharsets.UTF_8)
            }
            baos.write(b)
            prev = b
        }
        return baos.toString(StandardCharsets.UTF_8.name())
    }

    private fun extractParam(path: String, key: String): String? {
        val qIdx = path.indexOf('?')
        if (qIdx == -1) return null
        val query = path.substring(qIdx + 1)
        for (pair in query.split("&")) {
            val parts = pair.split("=")
            if (parts.size == 2 && parts[0] == key) {
                return URLDecoder.decode(parts[1], "UTF-8")
            }
        }
        return null
    }
}
