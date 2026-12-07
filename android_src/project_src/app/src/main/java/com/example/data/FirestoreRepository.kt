package com.example.data

import android.content.Context
import com.example.R
import com.example.model.TransferRecord
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await

class FirestoreRepository(context: Context) {

    private val db: FirebaseFirestore = FirebaseFirestore.getInstance(
        context.applicationContext.getString(R.string.firestore_database_id)
    )

    private val auth = Firebase.auth

    val currentUserId: String?
        get() = auth.currentUser?.uid

    suspend fun syncTransferRecord(record: TransferRecord) {
        val uid = currentUserId ?: return
        try {
            val docRef = db.collection("users")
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
