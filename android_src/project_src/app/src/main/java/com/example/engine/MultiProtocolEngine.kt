package com.example.engine

enum class ShareProtocol(val code: String, val displayNameAr: String, val defaultPort: Int) {
    SHAREIT("shareit", "وضع شيرت (SHAREit)", 2999),
    ZAPYA("zapya", "وضع زابيا (Zapya P2P)", 2999),
    SHAREME("shareme", "وضع شرمي (ShareMe)", 2999),
    EASYSHARE("easyshare", "وضع إيزي شار (EasyShare)", 2999),
    IPHONE("iphone", "وضع آيفون (AirDrop WebShare)", 2999),
    PC("pc", "وضع الكمبيوتر (FTP / HTTP)", 2999),
    DIRECT("direct", "وضع أندرويد المباشر (Direct)", 2999)
}

data class ActiveProtocolState(
    val currentProtocol: ShareProtocol = ShareProtocol.DIRECT,
    val broadcastPort: Int = 2999,
    val isBroadcasting: Boolean = false,
    val localIp: String = "192.168.43.1",
    val activePeersCount: Int = 0
)

class MultiProtocolEngine private constructor() {

    private var state = ActiveProtocolState()
    private val listeners = mutableListOf<(ActiveProtocolState) -> Unit>()

    fun setProtocol(protocol: ShareProtocol) {
        state = state.copy(
            currentProtocol = protocol,
            broadcastPort = protocol.defaultPort,
            isBroadcasting = true
        )
        notifyListeners()
    }

    fun updateLocalIp(ip: String) {
        state = state.copy(localIp = ip)
        notifyListeners()
    }

    fun setPeersCount(count: Int) {
        state = state.copy(activePeersCount = count)
        notifyListeners()
    }

    fun getState(): ActiveProtocolState = state

    fun addListener(listener: (ActiveProtocolState) -> Unit) {
        listeners.add(listener)
        listener(state)
    }

    fun removeListener(listener: (ActiveProtocolState) -> Unit) {
        listeners.remove(listener)
    }

    private fun notifyListeners() {
        listeners.forEach { it(state) }
    }

    companion object {
        val instance: MultiProtocolEngine by lazy { MultiProtocolEngine() }
    }
}
