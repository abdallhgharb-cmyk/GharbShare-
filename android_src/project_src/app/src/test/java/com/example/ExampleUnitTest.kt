package com.example

import com.example.model.FileCategory
import com.example.model.PeerDevice
import com.example.model.ShareFileItem
import com.example.model.TransferRecord
import com.example.model.TransferStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleUnitTest {

  @Test
  fun testByteFormatting() {
    assertEquals("0 B", ShareFileItem.formatBytes(0))
    assertEquals("500.0 B", ShareFileItem.formatBytes(500))
    assertEquals("1.0 KB", ShareFileItem.formatBytes(1024))
    assertEquals("1.5 MB", ShareFileItem.formatBytes((1.5 * 1024 * 1024).toLong()))
    assertEquals("2.0 GB", ShareFileItem.formatBytes(2L * 1024 * 1024 * 1024))
  }

  @Test
  fun testTransferRecordProgressAndSpeed() {
    val record = TransferRecord(
      id = "rec_test_1",
      fileName = "sample_photo.jpg",
      fileSize = 10000000L, // 10 MB
      bytesTransferred = 5000000L, // 5 MB
      isOutgoing = true,
      status = TransferStatus.TRANSFERRING,
      speedBps = 20971520L // 20 MB/s
    )

    assertEquals(0.5f, record.progress, 0.001f)
    assertEquals("20.0 MB/s", record.formattedSpeed)
    assertTrue(record.formattedSize.contains("MB"))
    assertTrue(record.formattedTransferred.contains("MB"))
  }

  @Test
  fun testPeerDeviceProperties() {
    val peer = PeerDevice(
      id = "192.168.43.50:8888",
      name = "iPhone 15 Pro",
      ipAddress = "192.168.43.50",
      port = 8888,
      deviceType = "iOS"
    )

    assertEquals("iPhone 15 Pro", peer.name)
    assertEquals("192.168.43.50", peer.ipAddress)
    assertEquals(8888, peer.port)
  }

  @Test
  fun testShareFileItemCategories() {
    val apk = ShareFileItem(
      id = "app_1",
      name = "WhatsApp.apk",
      size = 45000000L,
      mimeType = "application/vnd.android.package-archive",
      category = FileCategory.APP
    )
    val doc = ShareFileItem(
      id = "doc_1",
      name = "contract.pdf",
      size = 1200000L,
      mimeType = "application/pdf",
      category = FileCategory.DOCUMENT
    )

    assertEquals(FileCategory.APP, apk.category)
    assertEquals(FileCategory.DOCUMENT, doc.category)
  }
}
