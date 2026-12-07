package com.example.server

import android.content.Context
import android.os.Environment
import com.example.engine.MultiProtocolEngine
import com.example.model.ShareFileItem
import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.cio.*
import io.ktor.server.engine.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.coroutines.*
import java.io.File

class TrueHotspotServer(private val context: Context) {

    private var server: ApplicationEngine? = null
    private var isRunning = false
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    fun startServer(port: Int = 2999, sharedFiles: List<ShareFileItem> = emptyList()) {
        if (isRunning) return
        val appContext = context

        try {
            server = embeddedServer(CIO, port = port, host = "0.0.0.0") {
                routing {
                    get("/") {
                        val currentProto = MultiProtocolEngine.instance.getState().currentProtocol.displayNameAr
                        val html = WebShareHtml.generateHtml("Gharb Share ($currentProto)", sharedFiles)
                        call.respondText(html, ContentType.Text.Html)
                    }

                    get("/download/{id}") {
                        val fileId = call.parameters["id"]
                        val item = sharedFiles.find { it.id == fileId }
                        if (item != null) {
                            val file = File(item.uriString)
                            if (file.exists()) {
                                call.response.header(
                                    HttpHeaders.ContentDisposition,
                                    ContentDisposition.Attachment.withParameter(ContentDisposition.Parameters.FileName, item.name).toString()
                                )
                                call.respondFile(file)
                            } else {
                                call.respondText("الملف غير متوفر على مسار الجهاز", status = HttpStatusCode.NotFound)
                            }
                        } else {
                            call.respondText("الملف غير موجود في قائمة المشاركة", status = HttpStatusCode.NotFound)
                        }
                    }

                    get("/download/app-release.apk") {
                        val apkFile = File(appContext.applicationInfo.sourceDir)
                        if (apkFile.exists()) {
                            call.response.header(
                                HttpHeaders.ContentDisposition,
                                ContentDisposition.Attachment.withParameter(ContentDisposition.Parameters.FileName, "GharbShare_v2.8.0.apk").toString()
                            )
                            call.respondFile(apkFile)
                        } else {
                            call.respondText("حزمة APK غير متوفرة حالياً", status = HttpStatusCode.NotFound)
                        }
                    }
                }
            }

            scope.launch {
                server?.start(wait = false)
                isRunning = true
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    fun stopServer() {
        if (!isRunning) return
        scope.launch {
            server?.stop(1000, 2000)
            server = null
            isRunning = false
        }
    }

    fun isServerRunning(): Boolean = isRunning
}
