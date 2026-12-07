package com.example.data

import android.content.Context
import com.example.model.FileCategory
import com.example.model.ShareFileItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

object ZipUtils {

    suspend fun createBatchZipArchive(
        context: Context,
        files: List<ShareFileItem>,
        zipName: String = "SuperShare_Batch_${System.currentTimeMillis()}.zip"
    ): ShareFileItem? = withContext(Dispatchers.IO) {
        try {
            val cacheDir = File(context.cacheDir, "BatchZip")
            if (!cacheDir.exists()) cacheDir.mkdirs()

            val zipFile = File(cacheDir, zipName)
            ZipOutputStream(BufferedOutputStream(FileOutputStream(zipFile))).use { zos ->
                val buffer = ByteArray(64 * 1024)

                for (item in files) {
                    val inputStream = when {
                        item.filePath != null -> FileInputStream(File(item.filePath))
                        item.uri != null -> context.contentResolver.openInputStream(item.uri)
                        else -> null
                    } ?: continue

                    BufferedInputStream(inputStream).use { bis ->
                        val entry = ZipEntry(item.name)
                        zos.putNextEntry(entry)
                        var count: Int
                        while (bis.read(buffer).also { count = it } != -1) {
                            zos.write(buffer, 0, count)
                        }
                        zos.closeEntry()
                    }
                }
            }

            if (zipFile.exists() && zipFile.length() > 0) {
                ShareFileItem(
                    id = "batch_zip_${System.currentTimeMillis()}",
                    name = zipFile.name,
                    size = zipFile.length(),
                    mimeType = "application/zip",
                    filePath = zipFile.absolutePath,
                    category = FileCategory.OTHER
                )
            } else null
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }
}
