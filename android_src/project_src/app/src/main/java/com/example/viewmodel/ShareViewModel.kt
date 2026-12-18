package com.example.viewmodel

import android.app.Application
import android.graphics.Bitmap
import android.net.Uri
import androidx.compose.ui.graphics.ImageBitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.client.TransferSender
import com.example.data.MediaRepository
import com.example.data.NetworkUtils
import com.example.data.QrUtils
import com.example.model.FileCategory
import com.example.model.PeerDevice
import com.example.model.ScreenType
import com.example.model.ShareFileItem
import com.example.model.TransferRecord
import com.example.model.TransferStatus
import com.example.server.TransferServer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.File

data class ShareUiState(
    val currentScreen: ScreenType = ScreenType.HOME,
    val screenStack: List<ScreenType> = listOf(ScreenType.HOME),
    val deviceName: String = "",
    val localIp: String = "127.0.0.1",
    val serverPort: Int = 8888,
    val isServerRunning: Boolean = false,
    val serverError: String? = null,
    val webShareUrl: String = "",
    val qrBitmap: ImageBitmap? = null,
    
    // Media & Selection
    val selectedCategory: FileCategory = FileCategory.APP,
    val apps: List<ShareFileItem> = emptyList(),
    val photos: List<ShareFileItem> = emptyList(),
    val videos: List<ShareFileItem> = emptyList(),
    val audio: List<ShareFileItem> = emptyList(),
    val documents: List<ShareFileItem> = emptyList(),
    val contacts: List<ShareFileItem> = emptyList(),
    val recentFiles: List<ShareFileItem> = emptyList(),
    val selectedFiles: Set<ShareFileItem> = emptySet(),
    val searchQuery: String = "",
    val isLoadingMedia: Boolean = false,

    // Discovery & Transfer
    val isScanningPeers: Boolean = false,
    val discoveredPeers: List<PeerDevice> = emptyList(),
    val targetPeer: PeerDevice? = null,
    val activeTransfers: List<TransferRecord> = emptyList(),
    val transferHistory: List<TransferRecord> = emptyList(),
    val currentSpeedBps: Long = 0,
    val speedHistory: List<Long> = emptyList(),
    val isTransferComplete: Boolean = false,
    val isTransferPaused: Boolean = false,

    // Hotspot Info
    val hotspotSsid: String = "GharbShare-Direct",
    val hotspotPass: String = "12345678"
) {
    val totalSelectedBytes: Long
        get() = selectedFiles.sumOf { it.size }

    val formattedSelectedSize: String
        get() = ShareFileItem.formatBytes(totalSelectedBytes)

    val largeHistoryFiles: List<TransferRecord>
        get() = transferHistory.filter { it.fileSize > 20 * 1024 * 1024L }

    val duplicateHistoryFiles: List<TransferRecord>
        get() = transferHistory.groupBy { "${it.fileName}_${it.fileSize}" }
            .filter { it.value.size > 1 }
            .flatMap { it.value.drop(1) }
}

class ShareViewModel(application: Application) : AndroidViewModel(application) {

    val mediaRepository = MediaRepository(application)
    val firestoreRepository = com.example.data.FirestoreRepository(application)
    private val _uiState = MutableStateFlow(ShareUiState())
    val uiState: StateFlow<ShareUiState> = _uiState.asStateFlow()

    private var transferServer: TransferServer? = null
    private val transferSender = TransferSender(application) { record ->
        handleTransferUpdate(record)
    }

    private var scanJob: Job? = null
    private var transferJob: Job? = null

    init {
        val devName = NetworkUtils.getDeviceName()
        val ip = NetworkUtils.getLocalIpAddress()
        val url = "http://$ip:8888"
        val qr = QrUtils.generateQrBitmap(url, 512)

        _uiState.update {
            it.copy(
                deviceName = devName,
                localIp = ip,
                webShareUrl = url,
                qrBitmap = qr
            )
        }

        refreshMedia()
        loadHistory()
    }

    fun navigateTo(screen: ScreenType) {
        _uiState.update {
            val newStack = it.screenStack + screen
            it.copy(currentScreen = screen, screenStack = newStack)
        }
        when (screen) {
            ScreenType.RECEIVE_RADAR, ScreenType.WEB_SHARE_IOS -> startReceiving()
            ScreenType.SEND_RADAR -> startPeerDiscovery()
            else -> {}
        }
    }

    fun navigateBack(): Boolean {
        val stack = _uiState.value.screenStack
        if (stack.size > 1) {
            val newStack = stack.dropLast(1)
            val prevScreen = newStack.last()
            _uiState.update { it.copy(currentScreen = prevScreen, screenStack = newStack) }
            return true
        }
        return false
    }

    fun refreshMedia() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingMedia = true) }
            val apps = mediaRepository.getInstalledApps()
            val photos = mediaRepository.getPhotos()
            val videos = mediaRepository.getVideos()
            val audio = mediaRepository.getAudio()
            val docs = mediaRepository.getDocuments()
            val contacts = mediaRepository.getContacts()
            val recent = mediaRepository.getRecentFiles()

            _uiState.update {
                it.copy(
                    apps = apps,
                    photos = photos,
                    videos = videos,
                    audio = audio,
                    documents = docs,
                    contacts = contacts,
                    recentFiles = recent,
                    isLoadingMedia = false
                )
            }
        }
    }

    fun selectCategory(category: FileCategory) {
        _uiState.update { it.copy(selectedCategory = category) }
    }

    fun setSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun toggleFileSelection(file: ShareFileItem) {
        _uiState.update { current ->
            val set = current.selectedFiles.toMutableSet()
            if (set.contains(file)) {
                set.remove(file)
            } else {
                set.add(file)
            }
            current.copy(selectedFiles = set)
        }
    }

    fun clearSelection() {
        _uiState.update { it.copy(selectedFiles = emptySet()) }
    }

    fun selectAllCurrentCategory() {
        val currentCategoryFiles = when (_uiState.value.selectedCategory) {
            FileCategory.APP -> _uiState.value.apps
            FileCategory.PHOTO -> _uiState.value.photos
            FileCategory.VIDEO -> _uiState.value.videos
            FileCategory.AUDIO -> _uiState.value.audio
            FileCategory.DOCUMENT -> _uiState.value.documents
            FileCategory.OTHER -> emptyList()
        }
        _uiState.update { current ->
            val set = current.selectedFiles.toMutableSet()
            set.addAll(currentCategoryFiles)
            current.copy(selectedFiles = set)
        }
    }

    fun handleIncomingIntentUris(uris: List<Uri>) {
        viewModelScope.launch {
            val items = mutableListOf<ShareFileItem>()
            for (uri in uris) {
                mediaRepository.getFileItemFromUri(uri)?.let { items.add(it) }
            }
            if (items.isNotEmpty()) {
                _uiState.update { it.copy(selectedFiles = items.toSet()) }
                navigateTo(ScreenType.SEND_RADAR)
            }
        }
    }

    fun addSelectedUris(uris: List<Uri>) {
        viewModelScope.launch {
            val items = _uiState.value.selectedFiles.toMutableSet()
            for (uri in uris) {
                mediaRepository.getFileItemFromUri(uri)?.let { items.add(it) }
            }
            _uiState.update { it.copy(selectedFiles = items) }
        }
    }

    fun toggleTransferPause() {
        _uiState.update { current ->
            val paused = !current.isTransferPaused
            if (paused) {
                com.example.data.SoundEffects.playPauseSound()
            } else {
                com.example.data.SoundEffects.playResumeSound()
            }
            current.copy(isTransferPaused = paused)
        }
    }

    fun createBatchZipAndSend(peer: PeerDevice) {
        viewModelScope.launch {
            val selected = _uiState.value.selectedFiles.toList()
            if (selected.isEmpty()) return@launch
            val zipItem = com.example.data.ZipUtils.createBatchZipArchive(getApplication(), selected)
            if (zipItem != null) {
                _uiState.update { it.copy(selectedFiles = setOf(zipItem)) }
                connectAndSend(peer)
            }
        }
    }

    fun startReceiving() {
        val ip = NetworkUtils.getLocalIpAddress()
        val url = "http://$ip:8888"
        val qr = QrUtils.generateQrBitmap(url, 512)

        _uiState.update {
            it.copy(
                localIp = ip,
                webShareUrl = url,
                qrBitmap = qr,
                serverError = null
            )
        }

        if (transferServer == null) {
            transferServer = TransferServer(
                context = getApplication(),
                mediaRepository = mediaRepository,
                port = 8888,
                onServerState = { running, error ->
                    _uiState.update { state ->
                        state.copy(isServerRunning = running, serverError = error)
                    }
                }
            ) { record ->
                handleTransferUpdate(record)
            }
        }
        transferServer?.setSharedFiles(_uiState.value.selectedFiles.toList())
        transferServer?.start(_uiState.value.deviceName)
        // Become discoverable as a Wi-Fi Direct receiver for nearby Android phones.
        wifiP2pDiscovery.createReceiveGroup { groupIp ->
            _uiState.update { it.copy(localIp = groupIp, webShareUrl = "http://$groupIp:8888") }
        }
    }

    fun stopReceiving() {
        transferServer?.stop()
        _uiState.update { it.copy(isServerRunning = false) }
    }

    private val wifiP2pDiscovery = com.example.client.WifiP2pDiscoveryManager(application)

    fun startPeerDiscovery() {
        scanJob?.cancel()
        _uiState.update { it.copy(isScanningPeers = true, discoveredPeers = emptyList()) }

        // Start Wi-Fi Direct Discovery
        wifiP2pDiscovery.startDiscovery { p2pPeer ->
            _uiState.update { current ->
                val existing = current.discoveredPeers.toMutableList()
                if (existing.none { it.id == p2pPeer.id }) {
                    existing.add(p2pPeer)
                }
                current.copy(discoveredPeers = existing)
            }
        }

        scanJob = viewModelScope.launch {
            val ip = NetworkUtils.getLocalIpAddress()
            val subnet = ip.substringBeforeLast(".")
            val peers = transferSender.discoverPeers(subnet, ip)
            _uiState.update { current ->
                val combined = (current.discoveredPeers + peers).distinctBy { it.id }
                current.copy(discoveredPeers = combined, isScanningPeers = false)
            }
        }
    }

    fun connectAndSend(peer: PeerDevice) {
        val files = _uiState.value.selectedFiles.toList()
        if (files.isEmpty()) return

        if (peer.ipAddress.isBlank()) {
            val p2pDevice = wifiP2pDiscovery.discoveryState.value.discoveredDevices
                .firstOrNull { it.deviceAddress == peer.id }
            if (p2pDevice == null) {
                _uiState.update { it.copy(serverError = "لم يعد الجهاز ظاهراً؛ أعد البحث عن الأجهزة القريبة") }
                return
            }
            wifiP2pDiscovery.connectAndNegotiate(p2pDevice) { connectedPeer ->
                connectAndSend(connectedPeer)
            }
            return
        }

        com.example.data.SoundEffects.playStartSound()

        _uiState.update {
            it.copy(
                targetPeer = peer,
                currentScreen = ScreenType.TRANSFER_PROGRESS,
                screenStack = it.screenStack + ScreenType.TRANSFER_PROGRESS,
                isTransferComplete = false
            )
        }

        transferJob?.cancel()
        transferJob = viewModelScope.launch {
            transferSender.sendFiles(peer, files) {
                com.example.data.SoundEffects.playCompleteSound()
                _uiState.update { it.copy(isTransferComplete = true, currentSpeedBps = 0) }
                loadHistory()
            }
        }
    }

    fun connectByManualIp(ip: String, port: Int = 8888) {
        viewModelScope.launch {
            val peer = transferSender.pingPeer(ip, port) ?: PeerDevice(
                id = "$ip:$port",
                name = "Direct Receiver",
                ipAddress = ip,
                port = port
            )
            connectAndSend(peer)
        }
    }

    fun retryTransfer(record: TransferRecord) {
        viewModelScope.launch {
            val path = record.localFilePath
            if (path != null && File(path).exists()) {
                val fileItem = mediaRepository.getFileItemFromUri(Uri.fromFile(File(path)))
                if (fileItem != null) {
                    _uiState.update { it.copy(selectedFiles = setOf(fileItem)) }
                }
            }
            // Navigate to Send Radar to pick/retry sending
            navigateTo(ScreenType.SEND_RADAR)
        }
    }

    fun decodeAndConnectQr(bitmap: Bitmap) {
        viewModelScope.launch {
            val decodedText = QrUtils.decodeQrBitmap(bitmap) ?: return@launch
            // Expected format: http://192.168.x.x:8888
            val cleaned = decodedText.trim()
            val uri = Uri.parse(cleaned)
            val ip = uri.host
            val port = if (uri.port > 0) uri.port else 8888
            if (!ip.isNullOrEmpty()) {
                connectByManualIp(ip, port)
            }
        }
    }

    private fun handleTransferUpdate(record: TransferRecord) {
        _uiState.update { current ->
            val list = current.activeTransfers.toMutableList()
            val idx = list.indexOfFirst { it.id == record.id }
            if (idx != -1) {
                list[idx] = record
            } else {
                list.add(0, record)
            }
            val history = (current.speedHistory + record.speedBps).takeLast(40)
            current.copy(
                activeTransfers = list,
                currentSpeedBps = record.speedBps,
                speedHistory = history
            )
        }

        // Notification Foreground Service Update
        if (record.status == TransferStatus.TRANSFERRING || record.status == TransferStatus.CONNECTING) {
            com.example.service.TransferForegroundService.startOrUpdate(
                context = getApplication(),
                fileName = record.fileName,
                speed = record.formattedSpeed,
                progress = (record.progress * 100).toInt(),
                isPaused = _uiState.value.isTransferPaused
            )
        } else if (record.status == TransferStatus.COMPLETED || record.status == TransferStatus.FAILED) {
            com.example.service.TransferForegroundService.stop(getApplication())
            if (record.status == TransferStatus.COMPLETED) {
                viewModelScope.launch {
                    firestoreRepository.syncTransferRecord(record)
                }
                loadHistory()
            }
        }
    }

    fun deleteReceivedFile(record: TransferRecord) {
        viewModelScope.launch(Dispatchers.IO) {
            val path = record.localFilePath
            if (path != null) {
                val file = File(path)
                if (file.exists()) {
                    file.delete()
                }
            }
            loadHistory()
        }
    }

    fun loadHistory() {
        viewModelScope.launch(Dispatchers.IO) {
            val dir = mediaRepository.getReceivedDirectory()
            val filesList: List<File> = dir.listFiles()?.filter { it.isFile } ?: emptyList()
            val records = filesList.sortedByDescending { it.lastModified() }.map { file: File ->
                TransferRecord(
                    id = "hist_${file.name}",
                    fileName = file.name,
                    fileSize = file.length(),
                    bytesTransferred = file.length(),
                    isOutgoing = false,
                    status = TransferStatus.COMPLETED,
                    localFilePath = file.absolutePath,
                    timestamp = file.lastModified()
                )
            }
            _uiState.update { it.copy(transferHistory = records) }
        }
    }

    fun openReceivedFile(record: TransferRecord) {
        val path = record.localFilePath ?: return
        val file = File(path)
        if (file.exists()) {
            mediaRepository.openFile(file)
        }
    }

    fun shareReceivedFile(record: TransferRecord) {
        val path = record.localFilePath ?: return
        val file = File(path)
        if (file.exists()) {
            mediaRepository.shareFileIntent(file)
        }
    }

    override fun onCleared() {
        super.onCleared()
        stopReceiving()
        wifiP2pDiscovery.stopDiscovery()
        scanJob?.cancel()
        transferJob?.cancel()
    }
}
