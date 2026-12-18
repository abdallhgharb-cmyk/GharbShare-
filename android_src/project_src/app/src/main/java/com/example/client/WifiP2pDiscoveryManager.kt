package com.example.client

import android.annotation.SuppressLint
import android.content.Context
import android.net.wifi.WpsInfo
import android.net.wifi.p2p.WifiP2pConfig
import android.net.wifi.p2p.WifiP2pDevice
import android.net.wifi.p2p.WifiP2pInfo
import android.net.wifi.p2p.WifiP2pManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import com.example.model.PeerDevice
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class P2pDiscoveryStage {
    IDLE,
    SCANNING,
    PEERS_FOUND,
    NEGOTIATING_GROUP,
    GROUP_CONNECTED,
    ERROR
}

data class P2pDiscoveryState(
    val stage: P2pDiscoveryStage = P2pDiscoveryStage.IDLE,
    val discoveredDevices: List<WifiP2pDevice> = emptyList(),
    val groupOwnerIp: String? = null,
    val isGroupOwner: Boolean = false,
    val statusMessage: String = "جاهز للاكتشاف"
)

class WifiP2pDiscoveryManager(private val context: Context) {

    private val wifiP2pManager: WifiP2pManager? by lazy {
        context.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
    }

    private var channel: WifiP2pManager.Channel? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private val _discoveryState = MutableStateFlow(P2pDiscoveryState())
    val discoveryState: StateFlow<P2pDiscoveryState> = _discoveryState.asStateFlow()

    init {
        try {
            channel = wifiP2pManager?.initialize(context, Looper.getMainLooper()) {
                _discoveryState.value = _discoveryState.value.copy(
                    stage = P2pDiscoveryStage.IDLE,
                    statusMessage = "تم فصل قناة Wi-Fi Direct"
                )
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    @SuppressLint("MissingPermission")
    fun startDiscovery(onPeerDiscovered: (PeerDevice) -> Unit) {
        val manager = wifiP2pManager ?: return
        val ch = channel ?: return

        _discoveryState.value = _discoveryState.value.copy(
            stage = P2pDiscoveryStage.SCANNING,
            statusMessage = "جاري البحث عبر Wi-Fi Direct..."
        )

        try {
            manager.discoverPeers(ch, object : WifiP2pManager.ActionListener {
                override fun onSuccess() {
                    queryPeers(manager, ch, onPeerDiscovered, attemptsLeft = 18)
                }

                override fun onFailure(reason: Int) {
                    _discoveryState.value = _discoveryState.value.copy(
                        stage = P2pDiscoveryStage.ERROR,
                        statusMessage = "تعذر بدء الفحص المباشر (رمز: $reason)"
                    )
                }
            })
        } catch (e: Exception) {
            _discoveryState.value = _discoveryState.value.copy(
                stage = P2pDiscoveryStage.ERROR,
                statusMessage = e.localizedMessage ?: "خطأ في Wi-Fi Direct"
            )
        }
    }

    @SuppressLint("MissingPermission")
    fun createReceiveGroup(onGroupReady: (groupOwnerIp: String) -> Unit) {
        val manager = wifiP2pManager ?: return
        val ch = channel ?: return
        try {
            manager.createGroup(ch, object : WifiP2pManager.ActionListener {
                override fun onSuccess() {
                    requestNegotiatedConnectionInfo { info ->
                        val ip = info.groupOwnerAddress?.hostAddress
                        if (!ip.isNullOrBlank()) onGroupReady(ip)
                        else _discoveryState.value = _discoveryState.value.copy(
                            stage = P2pDiscoveryStage.ERROR,
                            statusMessage = "تم إنشاء المجموعة لكن عنوان IP لم يصبح جاهزاً"
                        )
                    }
                }

                override fun onFailure(reason: Int) {
                    _discoveryState.value = _discoveryState.value.copy(
                        stage = P2pDiscoveryStage.ERROR,
                        statusMessage = "تعذر إنشاء غرفة الاستلام (رمز: $reason)"
                    )
                }
            })
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    @SuppressLint("MissingPermission")
    fun connectAndNegotiate(
        device: WifiP2pDevice,
        onConnected: (PeerDevice) -> Unit
    ) {
        val manager = wifiP2pManager ?: return
        val ch = channel ?: return

        _discoveryState.value = _discoveryState.value.copy(
            stage = P2pDiscoveryStage.NEGOTIATING_GROUP,
            statusMessage = "جاري المصافحة وتفاوض عنوان IP مع ${device.deviceName}..."
        )

        val config = WifiP2pConfig().apply {
            deviceAddress = device.deviceAddress
            wps.setup = WpsInfo.PBC
        }

        try {
            manager.connect(ch, config, object : WifiP2pManager.ActionListener {
                override fun onSuccess() {
                    awaitGroupInfo(onInfo = { info ->
                        val hostIp = info.groupOwnerAddress?.hostAddress
                        if (!hostIp.isNullOrBlank() && !info.isGroupOwner) {
                            val peer = PeerDevice(
                                id = device.deviceAddress ?: hostIp,
                                name = device.deviceName ?: "GharbShare P2P",
                                ipAddress = hostIp,
                                port = 8888,
                                deviceType = "Wi-Fi Direct (Android ${Build.VERSION.RELEASE})"
                            )
                            onConnected(peer)
                        } else {
                            _discoveryState.value = _discoveryState.value.copy(
                                stage = P2pDiscoveryStage.ERROR,
                                statusMessage = "اتصل Wi-Fi Direct لكن الجهاز المحلي أصبح مالك المجموعة؛ أعد المحاولة من هاتف الاستقبال"
                            )
                        }
                    })
                }

                override fun onFailure(reason: Int) {
                    _discoveryState.value = _discoveryState.value.copy(
                        stage = P2pDiscoveryStage.ERROR,
                        statusMessage = "فشل تفاوض المجموعة (رمز: $reason)"
                    )
                }
            })
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    @SuppressLint("MissingPermission")
    fun requestNegotiatedConnectionInfo(onInfo: (WifiP2pInfo) -> Unit) {
        awaitGroupInfo(onInfo)
    }

    @SuppressLint("MissingPermission")
    private fun awaitGroupInfo(onInfo: (WifiP2pInfo) -> Unit, attemptsLeft: Int = 30) {
        val manager = wifiP2pManager ?: return
        val ch = channel ?: return
        try {
            manager.requestConnectionInfo(ch, WifiP2pManager.ConnectionInfoListener { info ->
                if (info != null && info.groupFormed && info.groupOwnerAddress != null) {
                    val ownerIp = info.groupOwnerAddress?.hostAddress
                    _discoveryState.value = _discoveryState.value.copy(
                        stage = P2pDiscoveryStage.GROUP_CONNECTED,
                        groupOwnerIp = ownerIp,
                        isGroupOwner = info.isGroupOwner,
                        statusMessage = "متصل عبر Wi-Fi Direct ($ownerIp)"
                    )
                    onInfo(info)
                } else if (attemptsLeft > 0) {
                    mainHandler.postDelayed({ awaitGroupInfo(onInfo, attemptsLeft - 1) }, 500L)
                } else {
                    _discoveryState.value = _discoveryState.value.copy(
                        stage = P2pDiscoveryStage.ERROR,
                        statusMessage = "انتهت مهلة انتظار اتصال Wi-Fi Direct"
                    )
                }
            })
        } catch (e: Exception) {
            _discoveryState.value = _discoveryState.value.copy(
                stage = P2pDiscoveryStage.ERROR,
                statusMessage = e.localizedMessage ?: "تعذر قراءة معلومات اتصال Wi-Fi Direct"
            )
        }
    }

    @SuppressLint("MissingPermission")
    private fun queryPeers(
        manager: WifiP2pManager,
        ch: WifiP2pManager.Channel,
        onPeerDiscovered: (PeerDevice) -> Unit,
        attemptsLeft: Int = 0
    ) {
        try {
            manager.requestPeers(ch) { peers ->
                val list = peers.deviceList.toList()
                _discoveryState.value = _discoveryState.value.copy(
                    stage = if (list.isNotEmpty()) P2pDiscoveryStage.PEERS_FOUND else P2pDiscoveryStage.SCANNING,
                    discoveredDevices = list,
                    statusMessage = if (list.isNotEmpty()) {
                        "تم اكتشاف ${list.size} جهاز عبر Wi-Fi Direct"
                    } else {
                        "بانتظار الأجهزة القريبة..."
                    }
                )

                // List every discovered peer. A peer does not need to be connected
                // before the user can select it and begin Wi-Fi Direct negotiation.
                list.forEach { p2pDevice ->
                    val address = p2pDevice.deviceAddress ?: return@forEach
                    onPeerDiscovered(
                        PeerDevice(
                            id = address,
                            name = p2pDevice.deviceName?.takeIf { it.isNotBlank() } ?: "جهاز قريب",
                            ipAddress = "",
                            port = 8888,
                            deviceType = "Wi-Fi Direct"
                        )
                    )
                }
                if (list.isEmpty() && attemptsLeft > 0) {
                    mainHandler.postDelayed({
                        queryPeers(manager, ch, onPeerDiscovered, attemptsLeft - 1)
                    }, 700L)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    fun stopDiscovery() {
        val manager = wifiP2pManager ?: return
        val ch = channel ?: return
        try {
            manager.stopPeerDiscovery(ch, null)
            _discoveryState.value = _discoveryState.value.copy(
                stage = P2pDiscoveryStage.IDLE,
                statusMessage = "تم إيقاف الاكتشاف"
            )
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
