package com.example.data

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import com.example.model.FileCategory
import com.example.model.ShareFileItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream

class MediaRepository(private val context: Context) {

    suspend fun getInstalledApps(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        val result = mutableListOf<ShareFileItem>()
        try {
            val pm = context.packageManager
            val apps = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getInstalledApplications(PackageManager.ApplicationInfoFlags.of(0L))
            } else {
                @Suppress("DEPRECATION")
                pm.getInstalledApplications(0)
            }

            for (app in apps) {
                // Filter user apps or apps with launcher intent
                val isSystem = (app.flags and ApplicationInfo.FLAG_SYSTEM) != 0
                val isUpdatedSystem = (app.flags and ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0
                val launchIntent = pm.getLaunchIntentForPackage(app.packageName)

                if ((!isSystem || isUpdatedSystem || launchIntent != null) && app.packageName != context.packageName) {
                    val apkFile = File(app.sourceDir)
                    if (apkFile.exists()) {
                        val label = pm.getApplicationLabel(app).toString()
                        result.add(
                            ShareFileItem(
                                id = "app_${app.packageName}",
                                name = "$label.apk",
                                size = apkFile.length(),
                                mimeType = "application/vnd.android.package-archive",
                                filePath = app.sourceDir,
                                packageName = app.packageName,
                                category = FileCategory.APP
                            )
                        )
                    }
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
        result.sortedBy { it.name.lowercase() }
    }

    suspend fun getPhotos(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        queryMediaStore(
            uri = MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            projection = arrayOf(
                MediaStore.Images.Media._ID,
                MediaStore.Images.Media.DISPLAY_NAME,
                MediaStore.Images.Media.SIZE,
                MediaStore.Images.Media.MIME_TYPE,
                MediaStore.Images.Media.DATE_MODIFIED
            ),
            category = FileCategory.PHOTO
        )
    }

    suspend fun getVideos(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        queryMediaStore(
            uri = MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
            projection = arrayOf(
                MediaStore.Video.Media._ID,
                MediaStore.Video.Media.DISPLAY_NAME,
                MediaStore.Video.Media.SIZE,
                MediaStore.Video.Media.MIME_TYPE,
                MediaStore.Video.Media.DATE_MODIFIED
            ),
            category = FileCategory.VIDEO
        )
    }

    suspend fun getAudio(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        queryMediaStore(
            uri = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
            projection = arrayOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.DATE_MODIFIED
            ),
            category = FileCategory.AUDIO
        )
    }

    suspend fun getDocuments(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        val result = mutableListOf<ShareFileItem>()
        try {
            val uri = MediaStore.Files.getContentUri("external")
            val projection = arrayOf(
                MediaStore.Files.FileColumns._ID,
                MediaStore.Files.FileColumns.DISPLAY_NAME,
                MediaStore.Files.FileColumns.SIZE,
                MediaStore.Files.FileColumns.MIME_TYPE,
                MediaStore.Files.FileColumns.DATE_MODIFIED
            )
            val selection = "${MediaStore.Files.FileColumns.MIME_TYPE} LIKE ? OR " +
                    "${MediaStore.Files.FileColumns.MIME_TYPE} LIKE ? OR " +
                    "${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE ? OR " +
                    "${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE ? OR " +
                    "${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE ?"
            val args = arrayOf(
                "application/%",
                "text/%",
                "%.pdf",
                "%.docx",
                "%.zip"
            )
            queryCursor(uri, projection, selection, args, FileCategory.DOCUMENT, result)
        } catch (e: Exception) {
            e.printStackTrace()
        }
        result
    }

    suspend fun getContacts(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        val list = mutableListOf<ShareFileItem>()
        try {
            val uri = android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI
            val projection = arrayOf(
                android.provider.ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
                android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER
            )
            context.contentResolver.query(uri, projection, null, null, null)?.use { cursor ->
                val nameCol = cursor.getColumnIndex(android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
                val numCol = cursor.getColumnIndex(android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER)
                val idCol = cursor.getColumnIndex(android.provider.ContactsContract.CommonDataKinds.Phone.CONTACT_ID)

                while (cursor.moveToNext()) {
                    val name = if (nameCol >= 0) cursor.getString(nameCol) ?: "Contact" else "Contact"
                    val number = if (numCol >= 0) cursor.getString(numCol) ?: "" else ""
                    val id = if (idCol >= 0) cursor.getLong(idCol) else System.currentTimeMillis()
                    val vcardText = "BEGIN:VCARD\nVERSION:3.0\nN:$name\nFN:$name\nTEL:$number\nEND:VCARD"

                    val safeName = name.replace(Regex("[^a-zA-Z0-9\\u0600-\\u06FF._-]"), "_").ifBlank { "contact_$id" }
                    val cacheFile = File(context.cacheDir, "${safeName}_$id.vcf")
                    if (cacheFile.canonicalPath.startsWith(context.cacheDir.canonicalPath + File.separator)) {
                        cacheFile.writeText(vcardText)
                    }

                    list.add(
                        ShareFileItem(
                            id = "contact_$id",
                            name = "$name ($number).vcf",
                            size = cacheFile.length(),
                            mimeType = "text/x-vcard",
                            filePath = cacheFile.absolutePath,
                            category = FileCategory.OTHER
                        )
                    )
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
        list.distinctBy { it.name }
    }

    suspend fun getRecentFiles(): List<ShareFileItem> = withContext(Dispatchers.IO) {
        val photos = getPhotos()
        val videos = getVideos()
        val docs = getDocuments()
        (photos + videos + docs).sortedByDescending { it.dateModified }.take(30)
    }

    private fun queryMediaStore(
        uri: Uri,
        projection: Array<String>,
        category: FileCategory
    ): List<ShareFileItem> {
        val list = mutableListOf<ShareFileItem>()
        queryCursor(uri, projection, null, null, category, list)
        return list
    }

    private fun queryCursor(
        uri: Uri,
        projection: Array<String>,
        selection: String?,
        selectionArgs: Array<String>?,
        category: FileCategory,
        destination: MutableList<ShareFileItem>
    ) {
        try {
            context.contentResolver.query(
                uri,
                projection,
                selection,
                selectionArgs,
                "${MediaStore.MediaColumns.DATE_MODIFIED} DESC"
            )?.use { cursor ->
                val idCol = cursor.getColumnIndex(MediaStore.MediaColumns._ID)
                val nameCol = cursor.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
                val sizeCol = cursor.getColumnIndex(MediaStore.MediaColumns.SIZE)
                val mimeCol = cursor.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE)
                val dateCol = cursor.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED)

                while (cursor.moveToNext()) {
                    val id = if (idCol >= 0) cursor.getLong(idCol) else 0L
                    val name = if (nameCol >= 0) cursor.getString(nameCol) ?: "file_$id" else "file_$id"
                    val size = if (sizeCol >= 0) cursor.getLong(sizeCol) else 0L
                    val mime = if (mimeCol >= 0) cursor.getString(mimeCol) ?: "*/*" else "*/*"
                    val date = if (dateCol >= 0) cursor.getLong(dateCol) * 1000L else System.currentTimeMillis()

                    val itemUri = Uri.withAppendedPath(uri, id.toString())
                    destination.add(
                        ShareFileItem(
                            id = "${category.name}_$id",
                            name = name,
                            size = size,
                            mimeType = mime,
                            uri = itemUri,
                            category = category,
                            dateModified = date
                        )
                    )
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun getFileItemFromUri(uri: Uri): ShareFileItem? = withContext(Dispatchers.IO) {
        try {
            var name = "shared_file_${System.currentTimeMillis()}"
            var size = 0L
            val mimeType = context.contentResolver.getType(uri) ?: "*/*"

            context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (cursor.moveToFirst()) {
                    if (nameIndex != -1) name = cursor.getString(nameIndex) ?: name
                    if (sizeIndex != -1) size = cursor.getLong(sizeIndex)
                }
            }

            val category = when {
                mimeType.startsWith("image/") -> FileCategory.PHOTO
                mimeType.startsWith("video/") -> FileCategory.VIDEO
                mimeType.startsWith("audio/") -> FileCategory.AUDIO
                mimeType.contains("android.package-archive") || name.endsWith(".apk", ignoreCase = true) -> FileCategory.APP
                mimeType.startsWith("text/") || mimeType.contains("pdf") || mimeType.contains("document") -> FileCategory.DOCUMENT
                else -> FileCategory.OTHER
            }

            ShareFileItem(
                id = "uri_${System.currentTimeMillis()}_${(100..999).random()}",
                name = name,
                size = size,
                mimeType = mimeType,
                uri = uri,
                category = category
            )
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    fun getReceivedDirectory(): File {
        val dir = File(context.getExternalFilesDir(null) ?: context.filesDir, "ReceivedFiles")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    fun openFile(file: File) {
        try {
            val extension = file.extension.lowercase()
            val mimeType = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension) ?: "*/*"
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)

            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, mimeType)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    fun shareFileIntent(file: File) {
        try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "*/*"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(Intent.createChooser(intent, "مشاركة الملف / Share File").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
