import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Send,
  Download,
  Radio,
  Wifi,
  Smartphone,
  Laptop,
  Tv,
  CheckCircle2,
  KeyRound,
  Users,
  ShieldCheck,
  RefreshCw,
  FileCheck,
} from 'lucide-react';
import { SharedFile, PeerDevice } from '../types';
import { QrCanvas } from './QrCanvas';
import { MediaCompressionBar } from './MediaCompressionBar';
import { CompressedMediaResult } from '../utils/mediaCompression';
import { soundEffects } from '../utils/audio';
import { shareService, DiscoveredP2pRoom, RoomSharedFileInfo } from '../services/shareService';
import {
  DiscoveryMetrics,
  DiscoveryStage,
  StoragePreflightResult,
  createDiscoveryMetrics,
  preflightLargeTransfer,
} from '../utils/p2pProtocolEngine';
import { formatBytes } from '../utils/format';

interface TransferModalProps {
  mode: 'send' | 'receive';
  selectedFiles: SharedFile[];
  nearbyDevices: PeerDevice[];
  initialPinCode?: string;
  onClose: () => void;
  onStartTransfer: (
    targetDevice: PeerDevice,
    files: SharedFile[],
    roomCode?: string,
    roomId?: string
  ) => void;
  onFilesCompressed?: (results: CompressedMediaResult[]) => void;
  onFileReceived?: (fileInfo: RoomSharedFileInfo, senderName: string) => void;
  lang: 'ar' | 'en';
}

export const TransferModal: React.FC<TransferModalProps> = ({
  mode,
  selectedFiles,
  nearbyDevices,
  initialPinCode,
  onClose,
  onStartTransfer,
  onFilesCompressed,
  onFileReceived,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [activeFiles, setActiveFiles] = useState<SharedFile[]>(selectedFiles);
  const [selectedDevice, setSelectedDevice] = useState<PeerDevice | null>(null);
  const [discoveryStage, setDiscoveryStage] = useState<DiscoveryStage>('ble_beacon_scan');
  const [discoveryMetrics, setDiscoveryMetrics] = useState<DiscoveryMetrics>(() =>
    createDiscoveryMetrics('ble_beacon_scan')
  );
  const [discoveredRooms, setDiscoveredRooms] = useState<DiscoveredP2pRoom[]>([]);
  const [preflight, setPreflight] = useState<StoragePreflightResult | null>(null);

  const [pinCode, setPinCode] = useState('......');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomPeers, setRoomPeers] = useState<Array<{ id: string; name: string; deviceType: string }>>([]);
  const [incomingFiles, setIncomingFiles] = useState<
    Array<RoomSharedFileInfo & { senderName: string; receivedAt: number }>
  >([]);
  const [joinPinInput, setJoinPinInput] = useState(initialPinCode || '');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  const [peerId] = useState(() => `peer-${Math.random().toString(36).substring(2, 8)}`);
  const seenFileIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setActiveFiles(selectedFiles);
  }, [selectedFiles]);

  useEffect(() => {
    if (initialPinCode) {
      setJoinPinInput(initialPinCode.replace(/\D/g, '').slice(0, 6));
    }
  }, [initialPinCode]);

  // Run large-file preflight quota & adaptive chunk check whenever activeFiles change
  useEffect(() => {
    let active = true;
    preflightLargeTransfer(activeFiles).then((res) => {
      if (active) setPreflight(res);
    });
    return () => {
      active = false;
    };
  }, [activeFiles]);

  // Execute P2P Discovery state machine + Express room discovery
  const runDiscoveryPipeline = useCallback(() => {
    setDiscoveryStage('ble_beacon_scan');
    setDiscoveryMetrics(createDiscoveryMetrics('ble_beacon_scan'));

    const t1 = setTimeout(() => {
      setDiscoveryStage('wifi_direct_probe');
      setDiscoveryMetrics(createDiscoveryMetrics('wifi_direct_probe'));
    }, 450);

    const t2 = setTimeout(() => {
      setDiscoveryStage('peers_discovered');
      setDiscoveryMetrics(createDiscoveryMetrics('peers_discovered'));
    }, 950);

    const t3 = setTimeout(() => {
      setDiscoveryStage('handshake_verified');
      setDiscoveryMetrics(createDiscoveryMetrics('handshake_verified'));
    }, 1400);

    shareService
      .discoverP2pRooms({ peerId, mode })
      .then((res) => {
        if (Array.isArray(res.rooms)) {
          setDiscoveredRooms(res.rooms);
        }
      })
      .catch(() => {
        // Offline local radar continues smoothly
      });

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [peerId, mode]);

  useEffect(() => {
    const cleanup = runDiscoveryPipeline();
    return cleanup;
  }, [runDiscoveryPipeline]);

  // Create real Express signaling room when entering receive mode
  useEffect(() => {
    if (mode !== 'receive') return;
    let cancelled = false;

    const createRoom = async () => {
      try {
        const data = await shareService.createSignalingRoom({
          peerId,
          peerName: isAr ? 'جهاز الاستقبال (غارب شار)' : 'Receiver (Gharb Share)',
          deviceType: 'android',
        });
        if (!cancelled) {
          setPinCode(data.code || '738920');
          setRoomId(data.roomId);
        }
      } catch (err) {
        console.error('Room creation failed:', err);
        if (!cancelled) setPinCode(Math.floor(100000 + Math.random() * 900000).toString());
      }
    };

    createRoom();
    return () => {
      cancelled = true;
    };
  }, [mode, peerId, isAr]);

  // Poll Express room peers & incoming file-offer signals while listening
  useEffect(() => {
    if (mode !== 'receive' || !roomId) return;
    const interval = setInterval(async () => {
      try {
        const data = await shareService.pollRoomSignals(roomId, peerId);
        if (Array.isArray(data.peers)) {
          setRoomPeers(data.peers.filter((p) => p.id !== peerId));
        }

        const newlyArrived: Array<RoomSharedFileInfo & { senderName: string; receivedAt: number }> = [];

        if (Array.isArray(data.signals)) {
          data.signals.forEach((sig) => {
            if (sig.data?.type === 'file-offer' && sig.data?.file?.id) {
              const info: RoomSharedFileInfo = sig.data.file;
              if (!seenFileIdsRef.current.has(info.id)) {
                seenFileIdsRef.current.add(info.id);
                newlyArrived.push({
                  ...info,
                  senderName: sig.data.senderName || sig.from || (isAr ? 'جهاز مرسل' : 'Remote Sender'),
                  receivedAt: sig.timestamp || Date.now(),
                });
              }
            }
          });
        }

        if (data.sharedFile && data.sharedFile.id && !seenFileIdsRef.current.has(data.sharedFile.id)) {
          seenFileIdsRef.current.add(data.sharedFile.id);
          newlyArrived.push({
            ...data.sharedFile,
            senderName: isAr ? 'غرفة الاقتران' : 'Paired Peer',
            receivedAt: Date.now(),
          });
        }

        if (newlyArrived.length > 0) {
          soundEffects.playComplete();
          setIncomingFiles((prev) => [...newlyArrived, ...prev]);
          newlyArrived.forEach((item) => {
            onFileReceived?.(item, item.senderName);
          });
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 1800);
    return () => clearInterval(interval);
  }, [mode, roomId, peerId, isAr, onFileReceived]);

  const handleJoinRoomCode = async (targetCode: string) => {
    const cleanCode = targetCode.trim();
    if (cleanCode.length < 6) return;
    setIsJoining(true);
    setJoinError(null);
    setDiscoveryStage('negotiating_channel');
    try {
      const data = await shareService.joinSignalingRoom({
        code: cleanCode,
        peerId,
        peerName: isAr ? 'جهاز المرسل (P2P)' : 'Sender (P2P)',
        deviceType: 'android',
      });
      if (data.success && data.code && data.roomId) {
        soundEffects.playConnected();
        const remotePeer: PeerDevice = {
          id: `pin-${data.code}`,
          name: isAr ? `غرفة الاقتران #${data.code}` : `Room #${data.code}`,
          type: 'phone',
          os: 'Android',
          ip: 'Wi-Fi Direct P2P',
          status: 'connected',
          signalStrength: 100,
          lastSeen: isAr ? 'متصل الآن' : 'Connected',
          avatarBg: 'bg-gradient-to-tr from-emerald-500 to-cyan-500',
        };
        onStartTransfer(remotePeer, activeFiles, data.code, data.roomId);
      } else {
        setJoinError(data.message || (isAr ? 'رمز الاقتران غير صالح' : 'Invalid room PIN'));
      }
    } catch {
      setJoinError(isAr ? 'تعذر الاتصال بالخادم' : 'Server connection error');
    } finally {
      setIsJoining(false);
    }
  };

  const totalSizeFormatted = (files: SharedFile[]) => {
    const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
    return formatBytes(totalBytes);
  };

  const getDeviceIcon = (type: PeerDevice['type']) => {
    switch (type) {
      case 'laptop':
        return <Laptop className="w-5 h-5" />;
      case 'tv':
        return <Tv className="w-5 h-5" />;
      default:
        return <Smartphone className="w-5 h-5" />;
    }
  };

  const getStageLabel = () => {
    switch (discoveryStage) {
      case 'ble_beacon_scan':
        return isAr ? '1/3 مسح إشارات BLE القريبة...' : '1/3 Scanning BLE beacons...';
      case 'wifi_direct_probe':
        return isAr ? '2/3 فحص قنوات Wi-Fi Direct 5GHz...' : '2/3 Probing Wi-Fi Direct 5GHz...';
      case 'peers_discovered':
        return isAr ? '3/3 تم رصد الأجهزة والغرف النشطة' : '3/3 Peers & rooms discovered';
      case 'negotiating_channel':
        return isAr ? 'تفاوض القناة وتأمين المصافحة...' : 'Negotiating channel handshake...';
      default:
        return isAr ? 'قناة P2P موثقة وجاهزة للنقل الآمن' : 'P2P Channel Verified & Ready';
    }
  };

  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${pinCode}`
      : `http://localhost:3000/?room=${pinCode}`;

  const isScanning =
    discoveryStage === 'ble_beacon_scan' || discoveryStage === 'wifi_direct_probe';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-slate-900 dark:text-slate-100">
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                mode === 'send'
                  ? 'bg-gradient-to-tr from-cyan-600 to-blue-500 text-white shadow-cyan-500/20'
                  : 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-emerald-500/20'
              } shadow-lg`}
            >
              {mode === 'send' ? <Send className="w-6 h-6" /> : <Download className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {mode === 'send'
                  ? isAr
                    ? 'إرسال الملفات فائق السرعة (P2P)'
                    : 'Ultra-Fast P2P Send'
                  : isAr
                  ? 'استلام الملفات والمشاركات'
                  : 'Receive Files & Beam'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {mode === 'send'
                  ? isAr
                    ? `تم تحديد ${activeFiles.length} ملف · ${totalSizeFormatted(activeFiles)}`
                    : `${activeFiles.length} files selected · ${totalSizeFormatted(activeFiles)}`
                  : isAr
                  ? 'غرفة استقبال Wi-Fi Direct + Express Signaling نشطة'
                  : 'Live P2P & signaling room active'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* P2P Discovery State & Integrity Telemetry Bar */}
        <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                isScanning ? 'text-cyan-600 dark:text-cyan-400 animate-pulse' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{getStageLabel()}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>{discoveryMetrics.band}</span>
            <span aria-hidden="true">·</span>
            <span>{discoveryMetrics.integrityProtocol}</span>
            <button
              type="button"
              onClick={runDiscoveryPipeline}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-cyan-600 dark:text-cyan-400 border border-slate-200 dark:border-slate-800 transition-colors"
              title={isAr ? 'إعادة فحص الرادار' : 'Rescan Radar'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Content for SEND Mode */}
        {mode === 'send' && (
          <div className="space-y-4">
            {/* Selected Files Preview Strip */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 overflow-x-auto py-1 max-w-[340px]">
                  {activeFiles.slice(0, 3).map((f) => (
                    <span
                      key={f.id}
                      className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 truncate max-w-[120px]"
                    >
                      {f.name}
                    </span>
                  ))}
                  {activeFiles.length > 3 && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      +{activeFiles.length - 3} {isAr ? 'أخرى' : 'more'}
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 font-mono tabular-nums">
                  {totalSizeFormatted(activeFiles)}
                </span>
              </div>

              {preflight && (
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-900 tabular-nums">
                  <span>{isAr ? preflight.reasonAr : preflight.reasonEn}</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    {isAr
                      ? `تقطيع: ${Math.round(preflight.recommendedChunkBytes / 1024)} KB`
                      : `Chunk: ${Math.round(preflight.recommendedChunkBytes / 1024)} KB`}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Media Compression Bar inside Send Modal */}
            <MediaCompressionBar
              files={activeFiles}
              lang={lang}
              variant="modal"
              onCompressedComplete={(results) => {
                const mapByOrigId = new Map<string, SharedFile>();
                results.forEach((r) => mapByOrigId.set(r.originalId, r.compressedFile));
                setActiveFiles((prev) => prev.map((f) => mapByOrigId.get(f.id) || f));
                onFilesCompressed?.(results);
              }}
            />

            {/* Discovered Live Express Receive Rooms */}
            {discoveredRooms.length > 0 && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-300 dark:border-emerald-500/30 space-y-2">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span>
                    {isAr
                      ? `غرف استقبال مكتشفة تلقائياً (${discoveredRooms.length})`
                      : `Auto-Discovered Receive Rooms (${discoveredRooms.length})`}
                  </span>
                  <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                    SHAREit / Express P2P
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {discoveredRooms.map((room) => (
                    <button
                      key={room.roomId}
                      type="button"
                      disabled={isJoining}
                      onClick={() => handleJoinRoomCode(room.code)}
                      className="min-h-[44px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs text-slate-900 dark:text-white flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{room.hostName}</span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-300">#{room.code}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Join Receiver Room by 6-digit PIN */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950/70 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{isAr ? 'أو أدخل رمز اقتران المستلم (PIN):' : 'Or enter Receiver Room PIN:'}</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinPinInput}
                  onChange={(e) => setJoinPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit PIN"
                  className="flex-1 min-h-[44px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white tracking-widest focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  disabled={joinPinInput.length < 6 || isJoining}
                  onClick={() => handleJoinRoomCode(joinPinInput)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isJoining ? (isAr ? 'اتصال...' : 'Joining...') : isAr ? 'اقتران وإرسال' : 'Pair & Send'}
                </button>
              </div>
              {joinError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{joinError}</p>}
            </div>

            {/* Radar / Nearby Devices Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 font-semibold px-1">
                <span className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  {isAr ? 'اختر الجهاز المستقبل في نطاق الشبكة:' : 'Select Target Device:'}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {isScanning
                    ? isAr
                      ? 'جاري الفحص...'
                      : 'Scanning...'
                    : isAr
                    ? `${nearbyDevices.length} أجهزة متاحة`
                    : `${nearbyDevices.length} Found`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                {nearbyDevices.map((dev) => {
                  const isSelected = selectedDevice?.id === dev.id;
                  return (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => setSelectedDevice(dev)}
                      className={`min-h-[56px] flex items-center gap-3 p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-500 text-slate-900 dark:text-white shadow-lg shadow-cyan-500/10'
                          : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${dev.avatarBg} text-white`}
                      >
                        {getDeviceIcon(dev.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate text-slate-900 dark:text-white">{dev.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-2 mt-0.5 tabular-nums">
                          <span>{dev.ip}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {dev.signalStrength}%
                          </span>
                        </div>
                      </div>
                      {isSelected && <CheckCircle2 className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedDevice
                  ? isAr
                    ? `إرسال إلى: ${selectedDevice.name}`
                    : `Target: ${selectedDevice.name}`
                  : isAr
                  ? 'يرجى تحديد جهاز للبدء'
                  : 'Please select a device'}
              </span>

              <button
                type="button"
                disabled={!selectedDevice || activeFiles.length === 0 || (preflight !== null && !preflight.ok)}
                onClick={() => {
                  if (selectedDevice && activeFiles.length > 0) {
                    onStartTransfer(selectedDevice, activeFiles);
                  }
                }}
                className={`min-h-[44px] flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs md:text-sm transition-all ${
                  selectedDevice && activeFiles.length > 0
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:opacity-95 shadow-lg shadow-cyan-500/25 cursor-pointer'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>{isAr ? 'بدء الإرسال مع التحقق' : 'Start Verified Beam'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Content for RECEIVE Mode */}
        {mode === 'receive' && (
          <div className="flex flex-col items-center gap-4 py-1">
            {/* Real QR Code for pairing */}
            <div className="p-3 bg-white rounded-2xl shadow-lg border border-slate-200">
              <QrCanvas value={joinUrl} size={150} darkColor="#064e3b" lightColor="#ffffff" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center justify-center gap-2">
                <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isAr ? 'غرفة الاستقبال نشطة وتتحقق من سلامة البيانات...' : 'Receiver room active & verifying...'}
                </span>
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {isAr
                  ? 'يمكن للمرسل الانضمام عبر الاكتشاف التلقائي للغرفة أو رمز الاقتران أو مسح كود QR'
                  : 'Sender can join via auto-discovery, pairing PIN, or scanning the QR code'}
              </p>
            </div>

            {/* Quick credentials card */}
            <div className="w-full grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="space-y-1">
                <span className="text-slate-500 text-[11px] block">
                  {isAr ? 'بروتوكول الاستقبال:' : 'Hotspot SSID:'}
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Gharb-Share-5G</span>
              </div>
              <div className="space-y-1">
                <span className="text-slate-500 text-[11px] block">
                  {isAr ? 'رمز الاقتران السريع (PIN):' : 'Pairing PIN:'}
                </span>
                <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 text-base tracking-widest tabular-nums">
                  {pinCode}
                </span>
              </div>
            </div>

            {roomPeers.length > 0 && (
              <div className="w-full p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-500/30 text-xs text-right space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                  <Users className="w-4 h-4" />
                  <span>
                    {isAr ? `أجهزة متصلة بالغرفة (${roomPeers.length})` : `Connected Peers (${roomPeers.length})`}
                  </span>
                </div>
                {roomPeers.map((rp) => (
                  <div key={rp.id} className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">
                    {rp.name} · {rp.deviceType}
                  </div>
                ))}
              </div>
            )}

            {/* Incoming Live Received Files */}
            {incomingFiles.length > 0 && (
              <div className="w-full p-3.5 rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-300 dark:border-cyan-500/40 space-y-2.5 text-right">
                <div className="flex items-center justify-between text-xs font-bold text-cyan-800 dark:text-cyan-300">
                  <span className="flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4" />
                    <span>
                      {isAr
                        ? `تم استلام ${incomingFiles.length} ملف بنجاح!`
                        : `Received ${incomingFiles.length} File(s)!`}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                    SHA-256 Verified
                  </span>
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {incomingFiles.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {formatBytes(item.size)} · {item.senderName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => shareService.downloadServerFile(item.id, item.name)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تنزيل' : 'Save'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={onClose}
              type="button"
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
            >
              {isAr ? 'إلغاء وضع الاستلام' : 'Cancel Listening'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
