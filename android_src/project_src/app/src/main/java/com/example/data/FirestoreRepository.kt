package com.example.data

import android.content.Context
import com.example.R
import com.example.model.TransferRecord
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await

/**
 * Cloud history is optional. The app must remain usable for local transfers
 * when google-services.json / Firebase initialization is not configured.
 */
class FirestoreRepository(context: Context) {

    private val appContext = context.applicationContext

    private val firebaseApp: FirebaseApp?
        get() = FirebaseApp.getApps(appContext).firstOrNull()

    private val db: FirebaseFirestore? by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
        runCatching {
            val app = firebaseApp ?: return@runCatching null
            val databaseId = appContext.getString(R.string.firestore_database_id)
            FirebaseFirestore.getInstance(app, databaseId)
        }.getOrNull()
    }

    private val auth: FirebaseAuth? by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
        runCatching {
            val app = firebaseApp ?: return@runCatching null
            FirebaseAuth.getInstance(app)
        }.getOrNull()
    }

    val currentUserId: String?
        get() = auth?.currentUser?.uid

    suspend fun syncTransferRecord(record: TransferRecord) {
        val database = db ?: return
        val uid = currentUserId ?: return
        try {
            val docRef = database.collection("users")
                .document(uid)
                .collection("transfers")
                .document(record.id)

            val payload = mapOf(
                "id" to record.id,
                "fileName" to record.fileName,
                "fileSize" to record.fileSize,
                "isOutgoing" to record.isOutgoing,
                "status" to record.status.name,
                "timestamp" to record.timestamp,
                "createdAt" to FieldValue.serverTimestamp()
            )

            docRef.set(payload).await()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
