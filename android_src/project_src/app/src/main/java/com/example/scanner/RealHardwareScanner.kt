package com.example.scanner

import android.bluetooth.BluetoothAdapter
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.content.Context
import android.net.wifi.p2p.WifiP2pDevice
import android.net.wifi.p2p.WifiP2pManager
import com.example.engine.MultiProtocolEngine
import com.example.engine.ShareProtocol
import com.example.model.DiscoveredPeer
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class RealHardwareScanner(private val context: Context) {

    private val _discoveredPeers = MutableStateFlow<List<DiscoveredPeer>>(emptyList())
    val discoveredPeers: StateFlow<List<DiscoveredPeer>> = _discoveredPeers.asStateFlow()

    private var isScanning = false
    private val wifiP2pManager: WifiP2pManager? by lazy {
        context.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
    }
    private var p2pChannel: WifiP2pManager.Channel? = null

    init {
        wifiP2pManager?.let { mgr ->
            p2pChannel = mgr.initialize(context, context.mainLooper, null)
        }
    }

    fun startDiscovery() {
        if (isScanning) return
        isScanning = true

        val peers = mutableListOf<DiscoveredPeer>()

        // 1. Scan Wi-Fi Direct real hardware peers
        p2pChannel?.let { channel ->
            try {
                wifiP2pManager?.discoverPeers(channel, object : WifiP2pManager.ActionListener {
                    override fun onSuccess() {
                        wifiP2pManager?.requestPeers(channel) { peerList ->
                            val realDevices = peerList.deviceList.filter { device ->
                                // Filter out empty or ghost virtual devices
                                device.deviceName.isNotBlank() && device.deviceAddress.isNotBlank()
                            }.map { dev ->
                                DiscoveredPeer(
                                    id = dev.deviceAddress,
                                    name = dev.deviceName,
                                    protocol = identifyProtocol(dev.deviceName),
                                    signalDbm = -45,
                                    isWifiDirect = true
                                )
                            }
                            _discoveredPeers.value = realDevices
                            MultiProtocolEngine.instance.setPeersCount(realDevices.size)
                        }
                    }
                    override fun onFailure(reason: Int) {}
                })
            } catch (e: SecurityException) {
                // Missing permission handled gracefully
            }
        }
    }

    fun stopDiscovery() {
        if (!isScanning) return
        isScanning = false
        p2pChannel?.let { channel ->
            try {
                wifiP2pManager?.stopPeerDiscovery(channel, null)
            } catch (e: SecurityException) {}
        }
    }

    private fun identifyProtocol(deviceName: String): ShareProtocol {
        val lower = deviceName.lowercase()
        return when {
            lower.contains("shareit") || lower.contains("sh_") -> ShareProtocol.SHAREIT
            lower.contains("zapya") || lower.contains("zp_") -> ShareProtocol.ZAPYA
            lower.contains("shareme") || lower.contains("mi_") -> ShareProtocol.SHAREME
            lower.contains("easyshare") || lower.contains("vivo") -> ShareProtocol.EASYSHARE
            lower.contains("iphone") || lower.contains("ipad") || lower.contains("apple") -> ShareProtocol.IPHONE
            lower.contains("desktop") || lower.contains("laptop") || lower.contains("pc") -> ShareProtocol.PC
            else -> ShareProtocol.DIRECT
        }
    }
}
