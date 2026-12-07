import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Download,
  HardDrive,
  Server,
  Play,
  Music,
  Image as ImageIcon,
  FileText,
  Radio,
  Wifi,
  Search,
  CheckCircle2,
  RefreshCw,
  Smartphone,
  Laptop,
  Tv,
  Zap,
  ArrowDownToLine,
  ArrowUpFromLine,
  Sliders,
  Moon,
  Sun,
  Languages,
  Plus,
  Check,
  ChevronRight,
  X,
  Share2,
  Menu,
  History,
  Sparkles,
  Lock,
  FileCheck2,
  Camera,
  Eye,
  Users,
  Archive,
  Activity,
} from 'lucide-react';

import {
  SharedFile,
  NetworkProtocol,
  PeerDevice,
  ActiveTransfer,
  FileCategory,
  TransferFile,
  TransferRecord,
} from '../types';
import {
  INITIAL_PROTOCOLS,
  INITIAL_DEVICES,
  INITIAL_FILES,
  INITIAL_TRANSFERS,
} from '../data/mockData';
import { VideoPlayerModal } from './VideoPlayerModal';
import { AudioPlayerDrawer } from './AudioPlayerDrawer';
import { ProtocolModal } from './ProtocolModal';
import { TransferModal } from './TransferModal';
import { WebShareModal } from './WebShareModal';
import { ShareDropdownMenu } from './ShareDropdownMenu';
import { BluetoothModal } from './BluetoothModal';
import { FileQRModal } from './FileQRModal';
import { DocumentReaderModal } from './DocumentReaderModal';
import { DrawerMenu } from './DrawerMenu';
import { ProtocolSimulatorView } from './ProtocolSimulatorView';
import { ProtocolMode } from './CompatibilityGrid';
import { PhoneCloneModal } from './PhoneCloneModal';
import { OfflineChatModal } from './OfflineChatModal';
import { FtpServerModal } from './FtpServerModal';
import { VaultModal } from './VaultModal';
import { PdfConverterModal } from './PdfConverterModal';
import { StorageCleanerModal } from './StorageCleanerModal';
import { PermissionsModal } from './PermissionsModal';
import { SoftApModal } from './SoftApModal';
import { CameraCaptureModal } from './CameraCaptureModal';
import { GroupShareModal } from './GroupShareModal';
import { AiAssistantModal } from './AiAssistantModal';
import { HistoryView } from './HistoryView';
import { BottomControlBar, ActiveMediaKind } from './BottomControlBar';
import { MediaGalleryCard } from './MediaGalleryCard';
import { MediaCompressionBar } from './MediaCompressionBar';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { DiagnosticLabModal } from './DiagnosticLabModal';
import { soundEffects } from '../utils/audio';
import { detectCategory, formatBytes } from '../utils/format';
import {
  sharedFileToTransferFile,
  transferFileToSharedFile,
  createTransferHistoryRecord,
  triggerFileDownload,
  uploadSharedFileToServer,
  extractVideoThumbnailAndDuration,
} from '../utils/fileHelpers';
import { CompressedMediaResult } from '../utils/mediaCompression';
import {
  preflightLargeTransfer,
  runVerifiedChunkedTransfer,
} from '../utils/p2pProtocolEngine';
import {
  PermissionActionScope,
  getMissingPermissionsForAction,
  loadPermissionStates,
  syncBrowserRuntimePermissions,
} from '../utils/permissionManager';
import { shareService, ServerConnectionStatus, BundleInfo } from '../services/shareService';

const HISTORY_STORAGE_KEY = 'gharb_history_v4';

export const GharbHomeScreen: React.FC = () => {
  // Localization & Theme state
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [isDark, setIsDark] = useState<boolean>(true);
  const isAr = lang === 'ar';

  // Live Express Server Connection Telemetry
  const [serverStatus, setServerStatus] = useState<ServerConnectionStatus>({
    state: 'checking',
    latencyMs: null,
    preferredIp: '192.168.1.105',
    webShareUrl: '',
    publishedFilesCount: 0,
    hasGeminiKey: false,
    version: '2.5.0',
    lastCheckedAt: null,
  });
  const [activeUploadProgress, setActiveUploadProgress] = useState<number | null>(null);
  const [bundleInfo, setBundleInfo] = useState<BundleInfo | null>(null);
  const [isDownloadingBundle, setIsDownloadingBundle] = useState(false);
  const localIp = serverStatus.preferredIp;

  // Protocols, Devices, Files & Transfers
  const [protocols, setProtocols] = useState<NetworkProtocol[]>(INITIAL_PROTOCOLS);
  const [devices] = useState<PeerDevice[]>(INITIAL_DEVICES);
  const [files, setFiles] = useState<SharedFile[]>(INITIAL_FILES);
  const [transfers, setTransfers] = useState<ActiveTransfer[]>(INITIAL_TRANSFERS);

  // Persistent History Records
  const [historyRecords, setHistoryRecords] = useState<TransferRecord[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'hist-init-1',
        fileName: 'Gharb_Share_Pro_v4.2.apk',
        fileSize: 24500000,
        fileType: 'APK',
        category: 'apps',
        direction: 'sent',
        peerName: 'Galaxy S24 Ultra',
        peerDevice: 'android',
        timestamp: Date.now() - 3600000,
        status: 'completed',
        progress: 100,
        speedMbps: 54.2,
        downloadUrl: '/GharbShare_v2.7.apk',
      },
    ];
  });

  // Encrypted Vault Files
  const [vaultFiles, setVaultFiles] = useState<TransferFile[]>([]);

  // Active category filter & search
  const [activeCategory, setActiveCategory] = useState<FileCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);

  // Primary Modals & Active Players
  const [activeVideoFile, setActiveVideoFile] = useState<SharedFile | null>(null);
  const [activeAudioFile, setActiveAudioFile] = useState<SharedFile | null>(null);
  const [activeDocFile, setActiveDocFile] = useState<SharedFile | null>(null);
  const [activeProtocolModal, setActiveProtocolModal] = useState<NetworkProtocol | null>(null);
  const [transferModalMode, setTransferModalMode] = useState<'send' | 'receive' | null>(null);
  const [showWebShareModal, setShowWebShareModal] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [activeTabSection, setActiveTabSection] = useState<'files' | 'transfers' | 'radar' | 'history'>('files');

  // Share Dropdown & Modals state
  const [openShareDropdownFileId, setOpenShareDropdownFileId] = useState<string | null>(null);
  const [isBatchShareDropdownOpen, setIsBatchShareDropdownOpen] = useState(false);
  const [isHeroShareDropdownOpen, setIsHeroShareDropdownOpen] = useState(false);
  const [bluetoothModalFiles, setBluetoothModalFiles] = useState<SharedFile[] | null>(null);
  const [fileQRModalFiles, setFileQRModalFiles] = useState<SharedFile[] | null>(null);

  // Drawer & Super-App Tool Modals
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeSimulatorMode, setActiveSimulatorMode] = useState<ProtocolMode | null>(null);
  const [showPhoneClone, setShowPhoneClone] = useState(false);
  const [showOfflineChat, setShowOfflineChat] = useState(false);
  const [showFtpServer, setShowFtpServer] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const [pdfTargetFile, setPdfTargetFile] = useState<TransferFile | null | undefined>(undefined);
  const [showCleaner, setShowCleaner] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);
  const [pendingPermissionContext, setPendingPermissionContext] = useState<{
    action: PermissionActionScope;
    resumeFn: () => void;
  } | null>(null);
  const [showSoftAp, setShowSoftAp] = useState(false);
  const [showCameraCapture, setShowCameraCapture] = useState(false);
  const [groupModalMode, setGroupModalMode] = useState<'create' | 'join' | null>(null);
  const [initialGroupCode, setInitialGroupCode] = useState<string | undefined>(undefined);
  const [initialRoomPin, setInitialRoomPin] = useState<string | undefined>(undefined);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  // Bottom 3-Button Bar Options Popover
  const [isBottomOptionsOpen, setIsBottomOptionsOpen] = useState(false);

  // Videos currently extracting Canvas thumbnail frames
  const [extractingThumbIds, setExtractingThumbIds] = useState<string[]>([]);

  // In-app Toast Notification
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // File Upload input ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Persist history
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyRecords));
    } catch {}
  }, [historyRecords]);

  // Extract real video frame & duration via HTML5 Video + Canvas
  const captureThumbnailForVideo = (fileId: string, source: File | string) => {
    setExtractingThumbIds((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
    extractVideoThumbnailAndDuration(source)
      .then(({ thumbnailUrl, duration }) => {
        if (thumbnailUrl || duration) {
          setFiles((prev) =>
            prev.map((item) =>
              item.id === fileId
                ? {
                    ...item,
                    thumbnailUrl: thumbnailUrl || item.thumbnailUrl,
                    duration: duration || item.duration,
                  }
                : item
            )
          );
        }
      })
      .finally(() => {
        setExtractingThumbIds((prev) => prev.filter((id) => id !== fileId));
      });
  };

  // Fetch real local network IP, server health telemetry, and shared files from Express via shareService
  const syncServerFiles = async () => {
    try {
      const serverFiles = await shareService.listSharedFiles();
      setServerStatus((prev) => ({
        ...prev,
        publishedFilesCount: serverFiles.length,
      }));
      if (serverFiles.length > 0) {
        const incomingVideosToExtract: Array<{ id: string; url: string }> = [];
        setFiles((prev) => {
          const existingServerIds = new Set(prev.map((f) => f.serverFileId).filter(Boolean));
          const incoming: SharedFile[] = serverFiles
            .filter((sf) => !existingServerIds.has(sf.id))
            .map((sf) => {
              const detected = detectCategory(sf.name, sf.type);
              const cat: FileCategory =
                detected === 'videos' ? 'video' : detected === 'music' ? 'audio' : detected;
              const ext = (sf.name.split('.').pop() || 'FILE').toUpperCase();
              const itemId = `srv-${sf.id}`;
              if (cat === 'video') {
                incomingVideosToExtract.push({ id: itemId, url: sf.downloadUrl });
              }
              return {
                id: itemId,
                serverFileId: sf.id,
                name: sf.name,
                size: sf.size,
                sizeFormatted: formatBytes(sf.size),
                category: cat,
                extension: ext,
                date: isAr ? 'من بوابة الويب' : 'From WebShare',
                url: sf.downloadUrl,
                thumbnailUrl: cat === 'photos' ? sf.downloadUrl : undefined,
                iconType:
                  cat === 'photos'
                    ? 'image'
                    : cat === 'apps'
                    ? 'apk'
                    : cat === 'video'
                    ? 'video'
                    : cat === 'audio'
                    ? 'audio'
                    : 'doc',
                downloadCount: sf.downloadCount || 0,
              };
            });
          return incoming.length > 0 ? [...incoming, ...prev] : prev;
        });

        incomingVideosToExtract.forEach(({ id, url }) => {
          captureThumbnailForVideo(id, url);
        });
      }
    } catch {
      // Transient network errors handled by telemetry status
    }
  };

  const refreshServerTelemetry = async (showCheckingState = false) => {
    if (showCheckingState) {
      setServerStatus((prev) => ({ ...prev, state: 'checking' }));
    }
    const nextStatus = await shareService.checkServerTelemetry(serverStatus);
    setServerStatus(nextStatus);
    if (nextStatus.state === 'online') {
      await syncServerFiles();
    }
  };

  const handleDownloadCompleteBundle = async () => {
    if (isDownloadingBundle) return;
    setIsDownloadingBundle(true);
    try {
      const result = await shareService.downloadCompleteBundleZip();
      setBundleInfo((prev) =>
        prev
          ? { ...prev, ready: true, sizeBytes: result.sizeBytes || prev.sizeBytes }
          : {
              ready: true,
              fileName: result.fileName,
              sizeBytes: result.sizeBytes,
              builtAt: Date.now(),
              includesDist: true,
              includesSource: true,
              downloadUrl: '/api/download/full-project',
            }
      );
      showToast(
        isAr
          ? `تم بدء تنزيل الحزمة الكاملة (${formatBytes(result.sizeBytes)})`
          : `Downloading complete bundle (${formatBytes(result.sizeBytes)})`
      );
    } catch {
      showToast(
        isAr
          ? 'تعذر تجهيز الحزمة المضغوطة حالياً'
          : 'Failed to download complete ZIP bundle'
      );
    } finally {
      setIsDownloadingBundle(false);
    }
  };

  useEffect(() => {
    refreshServerTelemetry(true);
    syncBrowserRuntimePermissions().catch(() => {});
    shareService.fetchBundleInfo().then((info) => {
      if (info) setBundleInfo(info);
    });
    const interval = setInterval(() => {
      refreshServerTelemetry(false);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // Auto-open Unified QR Group or Room PIN modal when scanned via /?group=CODE or /?room=PIN
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const groupParam = params.get('group');
      const roomParam = params.get('room');
      if (groupParam && groupParam.trim().length >= 4) {
        setInitialGroupCode(groupParam.trim());
        setGroupModalMode('join');
      } else if (roomParam && roomParam.trim().length >= 6) {
        setInitialRoomPin(roomParam.trim());
        setTransferModalMode('send');
      }
    } catch {
      // Ignore invalid URL query
    }
  }, []);

  // Toggle protocol active/inactive
  const handleToggleProtocol = (id: NetworkProtocol['id']) => {
    soundEffects.playClick();
    setProtocols((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const newStatus = p.status === 'active' ? 'inactive' : 'active';
          showToast(
            isAr
              ? `تم ${newStatus === 'active' ? 'تشغيل' : 'إيقاف'} ${p.nameAr}`
              : `${p.name} ${newStatus === 'active' ? 'enabled' : 'disabled'}`
          );
          return {
            ...p,
            status: newStatus,
            activeConnections: newStatus === 'active' ? p.activeConnections || 1 : 0,
          };
        }
        return p;
      })
    );
  };

  // Toggle Dark/Light Theme
  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  // Toggle Language
  const toggleLanguage = () => {
    const nextLang = lang === 'ar' ? 'en' : 'ar';
    setLang(nextLang);
    document.documentElement.setAttribute('dir', nextLang === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', nextLang);
  };

  // File selection
  const toggleFileSelection = (id: string) => {
    setSelectedFileIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Filtered files
  const filteredFiles = files.filter((f) => {
    const matchesCategory =
      activeCategory === 'all' ||
      f.category === activeCategory ||
      (activeCategory === 'video' && f.category === 'videos');
    const matchesSearch =
      f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.extension.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const selectAllFiles = () => {
    if (selectedFileIds.length === filteredFiles.length && filteredFiles.length > 0) {
      setSelectedFileIds([]);
    } else {
      setSelectedFileIds(filteredFiles.map((f) => f.id));
    }
  };

  const selectedFilesList = files.filter((f) => selectedFileIds.includes(f.id));

  // Handle local user file upload (+ auto-extract video frames + sync to Express)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles || uploadedFiles.length === 0) return;

    const rawList = Array.from(uploadedFiles);
    const videosToExtract: Array<{ id: string; file: File }> = [];

    const newFiles: SharedFile[] = rawList.map((file, idx) => {
      const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
      let cat: FileCategory = 'docs';
      let icon = 'doc';

      if (['MP4', 'MKV', 'AVI', 'MOV', 'WEBM', '3GP', 'M4V'].includes(ext) || file.type.startsWith('video/')) {
        cat = 'video';
        icon = 'video';
      } else if (['MP3', 'WAV', 'OGG', 'M4A', 'FLAC', 'AAC'].includes(ext) || file.type.startsWith('audio/')) {
        cat = 'audio';
        icon = 'audio';
      } else if (['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'SVG', 'HEIC', 'BMP'].includes(ext) || file.type.startsWith('image/')) {
        cat = 'photos';
        icon = 'image';
      } else if (['APK', 'EXE', 'DMG'].includes(ext)) {
        cat = 'apps';
        icon = 'apk';
      } else if (['ZIP', 'RAR', '7Z', 'TAR'].includes(ext)) {
        cat = 'archives';
        icon = 'archive';
      }

      const fileUrl = URL.createObjectURL(file);
      const itemId = `user-${Date.now()}-${idx}`;

      if (cat === 'video') {
        videosToExtract.push({ id: itemId, file });
      }

      return {
        id: itemId,
        name: file.name,
        size: file.size,
        sizeFormatted: formatBytes(file.size),
        category: cat,
        extension: ext,
        date: isAr ? 'الآن' : 'Just now',
        url: fileUrl,
        thumbnailUrl: cat === 'photos' ? fileUrl : undefined,
        iconType: icon,
        downloadCount: 0,
      };
    });

    setFiles((prev) => [...newFiles, ...prev]);
    setSelectedFileIds(newFiles.map((f) => f.id));
    soundEffects.playConnected();
    showToast(
      isAr
        ? `تمت إضافة ${newFiles.length} ملف وجاهز للمشاركة`
        : `Added ${newFiles.length} file(s) ready to share`
    );

    // Automatically capture real video frames + durations via HTML5 Canvas
    videosToExtract.forEach(({ id, file }) => {
      captureThumbnailForVideo(id, file);
    });

    // Sync files <= 15 MB to Express store via Service Layer with progress tracking
    for (const nf of newFiles) {
      if (nf.size <= 15 * 1024 * 1024) {
        setActiveUploadProgress(5);
        const res = await uploadSharedFileToServer(nf, 'Gharb Share User', (pct) => {
          setActiveUploadProgress(pct);
        });
        if (res) {
          setFiles((prev) =>
            prev.map((item) => (item.id === nf.id ? { ...item, serverFileId: res.fileId } : item))
          );
        }
      }
    }
    setActiveUploadProgress(null);
    await refreshServerTelemetry(false);
    e.target.value = '';
  };

  // Dynamic Automatic Permission Manager gate
  const ensurePermissionsThenRun = (action: PermissionActionScope, resumeFn: () => void) => {
    const states = loadPermissionStates();
    const missing = getMissingPermissionsForAction(action, states);
    if (missing.length > 0) {
      soundEffects.playClick();
      setPendingPermissionContext({ action, resumeFn });
      setShowPermissions(true);
      return;
    }
    resumeFn();
  };

  // Start transfer (local radar peer or PIN room) with preflight check & real-time SHA-256 chunk verification
  const handleStartTransfer = async (
    targetDevice: PeerDevice,
    filesToSend: SharedFile[],
    roomCode?: string,
    roomId?: string
  ) => {
    const preflight = await preflightLargeTransfer(filesToSend);
    if (!preflight.ok) {
      showToast(isAr ? preflight.reasonAr : preflight.reasonEn);
      return;
    }

    const createdAt = Date.now();
    const newTransfers: ActiveTransfer[] = filesToSend.map((file, idx) => ({
      id: `tr-${createdAt}-${idx}`,
      fileName: file.name,
      fileSize: file.size,
      fileSizeFormatted: file.sizeFormatted,
      progress: 5,
      speed: '48.2 MB/s',
      type: 'upload',
      peerName: targetDevice.name,
      status: 'transferring',
      category: file.category,
      eta: isAr ? 'جاري التقطيع والتحقق...' : 'Verifying chunks...',
      chunksVerified: 0,
      totalChunks: 4,
      retriesCount: 0,
      integrityStatus: 'verifying',
    }));

    setTransfers((prev) => [...newTransfers, ...prev]);
    setTransferModalMode(null);
    setInitialRoomPin(undefined);
    setSelectedFileIds([]);
    setActiveTabSection('transfers');
    soundEffects.playClick();

    // Resolve target roomId if roomCode was provided without roomId
    let resolvedRoomId = roomId;
    if (!resolvedRoomId && roomCode) {
      try {
        const lookup = await shareService.getBroadcastRoomByCode(roomCode);
        if (lookup.success && lookup.roomId) {
          resolvedRoomId = lookup.roomId;
        }
      } catch {}
    }

    // Sync files to Express store & attach offers to signaling room if paired
    filesToSend.forEach(async (f) => {
      if (f.size <= 15 * 1024 * 1024) {
        try {
          let activeFileId = f.serverFileId;
          if (!activeFileId) {
            const res = await uploadSharedFileToServer(f, targetDevice.name);
            if (res) {
              activeFileId = res.fileId;
              setFiles((prev) =>
                prev.map((item) => (item.id === f.id ? { ...item, serverFileId: res.fileId } : item))
              );
            }
          }
          if (activeFileId && resolvedRoomId) {
            await shareService.attachFileToRoom({
              roomId: resolvedRoomId,
              fileId: activeFileId,
              fromPeerId: 'gharb-sender-web',
            });
          }
        } catch {}
      }
    });

    // Execute real-time verified chunked transfer per file
    try {
      await Promise.all(
        filesToSend.map((file, idx) => {
          const transferId = newTransfers[idx].id;
          return runVerifiedChunkedTransfer(
            file,
            (update) => {
              setTransfers((prev) =>
                prev.map((tr) =>
                  tr.id === transferId
                    ? {
                        ...tr,
                        progress: update.progress,
                        speed: `${update.speedMbps} MB/s`,
                        chunksVerified: update.chunksVerified,
                        totalChunks: update.totalChunks,
                        retriesCount: update.retriesCount,
                        checksumHex: update.checksumHex,
                        integrityStatus: update.integrityStatus,
                        status: update.completed ? 'completed' : 'transferring',
                        eta: update.completed
                          ? isAr
                            ? 'اكتمل · موثق SHA-256'
                            : 'Verified · SHA-256'
                          : isAr
                          ? `جزء ${update.chunksVerified}/${update.totalChunks}`
                          : `Chunk ${update.chunksVerified}/${update.totalChunks}`,
                      }
                    : tr
                )
              );
            },
            shareService.verifyChunkIntegrity
          );
        })
      );

      soundEffects.playComplete();
      const records = filesToSend.map((f) =>
        createTransferHistoryRecord(f, targetDevice.name, 'sent', 54.8)
      );
      setHistoryRecords((prev) => [...records, ...prev]);
      showToast(
        isAr
          ? `تم إرسال ${filesToSend.length} ملف والتحقق من سلامة SHA-256 بنجاح!`
          : `Sent & SHA-256 verified ${filesToSend.length} file(s) to ${targetDevice.name}!`
      );
    } catch {
      showToast(
        isAr
          ? 'حدث خطأ غير متوقع أثناء التحقق من سلامة النقل'
          : 'Unexpected error during verified transfer'
      );
    }
  };

  // Launch appropriate media player / doc reader / real download
  const handleOpenFile = (file: SharedFile) => {
    soundEffects.playClick();
    if (file.category === 'video' || file.category === 'videos') {
      setActiveVideoFile(file);
    } else if (file.category === 'audio' || file.category === 'music') {
      setActiveAudioFile(file);
    } else if (file.category === 'photos' && file.url) {
      setPreviewImage(file.url);
    } else if (file.category === 'docs') {
      setActiveDocFile(file);
    } else {
      triggerFileDownload(file);
      showToast(isAr ? `بدأ تنزيل ${file.name}` : `Downloading ${file.name}`);
    }
  };

  // Handle sharing method selection from dropdown with dynamic permission gating
  const handleSelectShareMethod = (method: 'wifi' | 'bluetooth' | 'qr', targetFiles: SharedFile[]) => {
    if (targetFiles.length === 0) return;
    soundEffects.playClick();
    if (method === 'wifi') {
      ensurePermissionsThenRun('send', () => {
        setSelectedFileIds(targetFiles.map((f) => f.id));
        setTransferModalMode('send');
      });
    } else if (method === 'bluetooth') {
      ensurePermissionsThenRun('bluetooth', () => {
        setBluetoothModalFiles(targetFiles);
      });
    } else if (method === 'qr') {
      ensurePermissionsThenRun('share_qr', () => {
        setFileQRModalFiles(targetFiles);
      });
    }
  };

  // Move selected files into Encrypted Vault
  const handleMoveToVault = (targets: SharedFile[]) => {
    if (targets.length === 0) return;
    const converted = targets.map((f) => ({ ...sharedFileToTransferFile(f), isVault: true }));
    setVaultFiles((prev) => [...converted, ...prev]);
    setSelectedFileIds([]);
    soundEffects.playConnected();
    showToast(
      isAr
        ? `تم تأمين ${targets.length} ملف في الخزانة المشفرة`
        : `Secured ${targets.length} file(s) in Encrypted Vault`
    );
  };

  // Save compressed photo/video copies, select them for immediate transfer, and sync to Express
  const handleMediaCompressed = async (results: CompressedMediaResult[]) => {
    if (results.length === 0) return;
    const compressedList = results.map((r) => r.compressedFile);
    const replacementMap = new Map<string, string>();
    results.forEach((r) => replacementMap.set(r.originalId, r.compressedFile.id));

    setFiles((prev) => [...compressedList, ...prev]);
    setSelectedFileIds((prev) => {
      const next = prev.map((id) => replacementMap.get(id) || id);
      compressedList.forEach((cf) => {
        if (!next.includes(cf.id)) next.push(cf.id);
      });
      return next;
    });

    const totalSaved = results.reduce(
      (sum, r) => sum + Math.max(0, r.originalBytes - r.compressedBytes),
      0
    );
    showToast(
      isAr
        ? `تم حفظ ${results.length} ملف مضغوط وتوفير ${formatBytes(totalSaved)}`
        : `Saved ${results.length} compressed file(s), saving ${formatBytes(totalSaved)}`
    );

    for (const r of results) {
      if (r.compressedBlob.size <= 15 * 1024 * 1024) {
        try {
          const uploaded = await shareService.uploadRawFile(
            r.compressedBlob,
            r.compressedFile.name,
            'Gharb Share Compressor'
          );
          setFiles((prev) =>
            prev.map((item) =>
              item.id === r.compressedFile.id
                ? { ...item, serverFileId: uploaded.id }
                : item
            )
          );
        } catch {
          // Offline / local mode still keeps compressed blob intact
        }
      }
    }
    await refreshServerTelemetry(false);
  };

  // Derive active media player state for BottomControlBar
  const activePhotoFile: SharedFile | null = previewImage
    ? files.find((f) => f.url === previewImage) || {
        id: 'preview-photo',
        name: isAr ? 'صورة معروضة' : 'Preview Photo',
        size: 0,
        sizeFormatted: 'Image',
        category: 'photos',
        extension: 'IMG',
        date: isAr ? 'الآن' : 'Now',
        url: previewImage,
        iconType: 'image',
      }
    : null;

  const activeMediaKind: ActiveMediaKind = activeVideoFile
    ? 'video'
    : previewImage
    ? 'photo'
    : activeAudioFile
    ? 'audio'
    : activeDocFile
    ? 'doc'
    : null;

  const activeMediaFile: SharedFile | null =
    activeVideoFile || activePhotoFile || activeAudioFile || activeDocFile;

  const hasOpenOverlay = Boolean(
    activeVideoFile ||
      previewImage ||
      activeAudioFile ||
      activeDocFile ||
      activeProtocolModal ||
      transferModalMode ||
      showWebShareModal ||
      bluetoothModalFiles ||
      fileQRModalFiles ||
      isDrawerOpen ||
      activeSimulatorMode ||
      showPhoneClone ||
      showOfflineChat ||
      showFtpServer ||
      showVault ||
      pdfTargetFile !== undefined ||
      showCleaner ||
      showPermissions ||
      showSoftAp ||
      showCameraCapture ||
      groupModalMode ||
      showAiModal ||
      showDiagnostics ||
      activeTabSection !== 'files'
  );

  // Center X Button: Close Video, Photos, Music, Docs, or any active overlay & return immediately to main home
  const handleCloseAllAndHome = () => {
    setIsBottomOptionsOpen(false);
    setActiveVideoFile(null);
    setPreviewImage(null);
    setActiveAudioFile(null);
    setActiveDocFile(null);
    setActiveProtocolModal(null);
    setTransferModalMode(null);
    setInitialRoomPin(undefined);
    setShowWebShareModal(false);
    setBluetoothModalFiles(null);
    setFileQRModalFiles(null);
    setIsDrawerOpen(false);
    setActiveSimulatorMode(null);
    setShowPhoneClone(false);
    setShowOfflineChat(false);
    setShowFtpServer(false);
    setShowVault(false);
    setPdfTargetFile(undefined);
    setShowCleaner(false);
    setShowPermissions(false);
    setShowSoftAp(false);
    setShowCameraCapture(false);
    setGroupModalMode(null);
    setShowAiModal(false);
    setShowDiagnostics(false);
    setOpenShareDropdownFileId(null);
    setIsBatchShareDropdownOpen(false);
    setIsHeroShareDropdownOpen(false);
    setActiveTabSection('files');
  };

  // Bottom Back Button: Step back by closing the topmost active media/modal/tab
  const handleBottomBack = () => {
    if (isBottomOptionsOpen) {
      setIsBottomOptionsOpen(false);
      return;
    }
    if (previewImage) {
      setPreviewImage(null);
      return;
    }
    if (activeVideoFile) {
      setActiveVideoFile(null);
      return;
    }
    if (activeDocFile) {
      setActiveDocFile(null);
      return;
    }
    if (activeAudioFile) {
      setActiveAudioFile(null);
      return;
    }
    if (pdfTargetFile !== undefined) {
      setPdfTargetFile(undefined);
      return;
    }
    if (
      activeProtocolModal ||
      transferModalMode ||
      showWebShareModal ||
      bluetoothModalFiles ||
      fileQRModalFiles ||
      isDrawerOpen ||
      activeSimulatorMode ||
      showPhoneClone ||
      showOfflineChat ||
      showFtpServer ||
      showVault ||
      showCleaner ||
      showPermissions ||
      showSoftAp ||
      showCameraCapture ||
      groupModalMode ||
      showAiModal ||
      showDiagnostics
    ) {
      handleCloseAllAndHome();
      return;
    }
    if (activeTabSection !== 'files') {
      setActiveTabSection('files');
      return;
    }
    if (activeCategory !== 'all' || searchQuery) {
      setActiveCategory('all');
      setSearchQuery('');
      return;
    }
    if (selectedFileIds.length > 0) {
      setSelectedFileIds([]);
      return;
    }
    showToast(isAr ? 'أنت في الشاشة الرئيسية' : 'Already on Home screen');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 pb-24">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        multiple
        className="hidden"
      />

      {/* In-app Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-slate-800 border border-cyan-500/40 text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. TOP APP BAR (الشريط العلوي) */}
      {/* ============================================================== */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/90 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800/80 px-4 lg:px-8 py-3.5 transition-colors">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Menu + Brand & Network Status */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              onClick={() => setIsDrawerOpen(true)}
              type="button"
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
              title={isAr ? 'القائمة والأدوات المتقدمة' : 'Menu & Power Tools'}
              aria-label={isAr ? 'فتح القائمة الجانبية' : 'Open Menu'}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{isAr ? 'غارب شار' : 'Gharb Share'}</span>
                  <span className="text-cyan-600 dark:text-cyan-400 text-xs font-mono font-normal">v4.5</span>
                </h1>
                <button
                  type="button"
                  onClick={() => refreshServerTelemetry(true)}
                  title={isAr ? 'انقر لفحص وتحديث حالة اتصال الخادم' : 'Click to test & refresh server connection'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border transition-colors cursor-pointer ${
                    serverStatus.state === 'online'
                      ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                      : serverStatus.state === 'checking'
                      ? 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                      : 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      serverStatus.state === 'online'
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : serverStatus.state === 'checking'
                        ? 'bg-amber-500 dark:bg-amber-400 animate-ping'
                        : 'bg-rose-500 dark:bg-rose-400'
                    }`}
                  />
                  <span>
                    {serverStatus.state === 'online'
                      ? isAr
                        ? 'متصل'
                        : 'Online'
                      : serverStatus.state === 'checking'
                      ? isAr
                        ? 'فحص...'
                        : 'Checking'
                      : isAr
                      ? 'منقطع'
                      : 'Offline'}
                  </span>
                  {serverStatus.latencyMs !== null && (
                    <span className="tabular-nums opacity-85">• {serverStatus.latencyMs}ms</span>
                  )}
                  <span className="hidden sm:inline opacity-85">• {localIp}</span>
                  <span className="hidden md:inline text-cyan-700 dark:text-cyan-300 font-bold">
                    • {serverStatus.publishedFilesCount} {isAr ? 'منشور' : 'shared'}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                {isAr ? 'منظومة المشاركة فائقة السرعة وشبكة المشغلات' : 'High-Speed Local File Sharing & Media Hub'}
              </p>
            </div>
          </div>

          {/* Quick Search */}
          <div className="hidden md:flex items-center flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'بحث في ملفات الشير، التطبيقات، والمشغلات...' : 'Search shared files, apps, and media...'}
                className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pr-9 pl-4 py-2 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  type="button"
                  className="absolute top-1/2 -translate-y-1/2 left-3 text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Top Actions: Camera / Diagnostic Lab / AI / History / Transfers / Lang / Theme */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => ensurePermissionsThenRun('camera', () => setShowCameraCapture(true))}
              type="button"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
              title={isAr ? 'تصوير أو مسح QR فوري' : 'Camera & QR Scanner'}
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowDiagnostics(true)}
              type="button"
              className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
              title={isAr ? 'مختبر الفحص والتشخيص الحي (100% Audit)' : 'Live Diagnostic Lab'}
            >
              <Activity className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowAiModal(true)}
              type="button"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-purple-500 dark:hover:text-purple-400 transition-colors cursor-pointer"
              title={isAr ? 'المساعد الذكي لفحص الملفات' : 'AI File Inspector'}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            <button
              onClick={() => setActiveTabSection(activeTabSection === 'history' ? 'files' : 'history')}
              type="button"
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                activeTabSection === 'history'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500 dark:text-emerald-400'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-500 dark:hover:text-emerald-400'
              }`}
              title={isAr ? 'سجل النقل والمشاركة' : 'Transfer History'}
            >
              <History className="w-4 h-4" />
            </button>

            <button
              onClick={() => setActiveTabSection(activeTabSection === 'transfers' ? 'files' : 'transfers')}
              type="button"
              className="relative p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              title={isAr ? 'التحويلات الجارية' : 'Active Transfers'}
            >
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline font-mono tabular-nums">
                {transfers.filter((t) => t.status === 'transferring').length}
              </span>
            </button>

            <button
              onClick={toggleLanguage}
              type="button"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors text-xs font-bold"
              title={isAr ? 'Switch to English' : 'التحويل للعربية'}
            >
              <span className="flex items-center gap-1 font-mono">
                <Languages className="w-4 h-4" />
                <span>{isAr ? 'EN' : 'عربي'}</span>
              </span>
            </button>

            <button
              onClick={toggleTheme}
              type="button"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-amber-500 dark:hover:text-yellow-400 transition-colors"
              title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 lg:px-8 pt-6 space-y-6">

        {/* ============================================================== */}
        {/* 2. MAIN TRANSFER HERO BUTTONS (ترتيب الأزرار الأصلي الأساسي) */}
        {/* ============================================================== */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {/* 1. زر إرسال (SEND) */}
          <button
            type="button"
            onClick={() => {
              ensurePermissionsThenRun('send', () => {
                if (selectedFilesList.length === 0) {
                  fileInputRef.current?.click();
                } else {
                  setTransferModalMode('send');
                }
              });
            }}
            className="group relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-cyan-600 via-blue-600 to-indigo-700 text-white shadow-xl shadow-cyan-600/20 hover:shadow-cyan-500/30 transition-all hover:scale-[1.02] active:scale-[0.99] flex flex-col justify-between min-h-[140px] text-right cursor-pointer"
          >
            <div className="flex items-center justify-between w-full">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-inner group-hover:scale-110 transition-transform">
                <Send className="w-6 h-6 rotate-12" />
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white/20 text-white font-bold backdrop-blur-sm">
                {selectedFilesList.length > 0 ? `${selectedFilesList.length} ${isAr ? 'محدد' : 'Selected'}` : (isAr ? 'جاهز' : 'Ready')}
              </span>
            </div>

            <div>
              <h2 className="text-lg md:text-xl font-black tracking-tight text-white">
                {isAr ? 'إرسال ملفات' : 'Send Files'}
              </h2>
              <p className="text-xs text-cyan-100/80 mt-0.5 line-clamp-1">
                {isAr ? 'إرسال سريع إلى الهواتف والكمبيوتر' : 'Fast beam to phones & PC'}
              </p>
            </div>
            <div className="absolute -bottom-8 -right-8 w-24 h-24 rounded-full bg-cyan-400/20 blur-xl pointer-events-none" />
          </button>

          {/* 2. زر استلام (RECEIVE) */}
          <button
            type="button"
            onClick={() =>
              ensurePermissionsThenRun('receive', () => setTransferModalMode('receive'))
            }
            className="group relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white shadow-xl shadow-emerald-600/20 hover:shadow-emerald-500/30 transition-all hover:scale-[1.02] active:scale-[0.99] flex flex-col justify-between min-h-[140px] text-right cursor-pointer"
          >
            <div className="flex items-center justify-between w-full">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-inner group-hover:scale-110 transition-transform">
                <Download className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white/20 text-white font-bold backdrop-blur-sm">
                {isAr ? 'استماع' : 'Listen'}
              </span>
            </div>

            <div>
              <h2 className="text-lg md:text-xl font-black tracking-tight text-white">
                {isAr ? 'استلام ملفات' : 'Receive Files'}
              </h2>
              <p className="text-xs text-emerald-100/80 mt-0.5 line-clamp-1">
                {isAr ? 'إنشاء نقطة استقبال والاقتران' : 'Generate radar beam & pair'}
              </p>
            </div>
            <div className="absolute -bottom-8 -right-8 w-24 h-24 rounded-full bg-emerald-400/20 blur-xl pointer-events-none" />
          </button>

          {/* 3. زر مشاركة (SHARE & DROPDOWN MENU) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsHeroShareDropdownOpen(!isHeroShareDropdownOpen)}
              className="group relative overflow-hidden rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 shadow-lg text-slate-900 dark:text-slate-100 transition-all hover:scale-[1.02] active:scale-[0.99] flex flex-col justify-between min-h-[140px] text-right w-full cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <div className="w-12 h-12 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800/80 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <Share2 className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 border border-slate-200 dark:border-slate-700">
                  {isAr ? '3 طرق' : '3 ways'}
                </span>
              </div>

              <div>
                <h2 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  <span>{isAr ? 'مشاركة' : 'Share'}</span>
                  <ChevronRight className="w-4 h-4 text-cyan-500 dark:text-cyan-400 group-hover:translate-x-1 transition-transform" />
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {isAr ? 'بلوتوث، واي فاي، أو رمز QR' : 'Bluetooth, Wi-Fi, or QR Code'}
                </p>
              </div>
            </button>

            <ShareDropdownMenu
              isOpen={isHeroShareDropdownOpen}
              onClose={() => setIsHeroShareDropdownOpen(false)}
              onSelectMethod={(method) => {
                const target = selectedFilesList.length > 0 ? selectedFilesList : [files[0]];
                handleSelectShareMethod(method, target);
              }}
              targetFileName={
                selectedFilesList.length > 0
                  ? `${selectedFilesList.length} ${isAr ? 'ملفات' : 'files'}`
                  : files[0]?.name
              }
              lang={lang}
              align="center"
              position="bottom"
            />
          </div>

          {/* 4. زر سيرفر الشير والمجلدات (NETWORK SHARE HUB) */}
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setActiveTabSection('files');
              setShowWebShareModal(true);
            }}
            className="group relative overflow-hidden rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 shadow-lg text-slate-900 dark:text-slate-100 transition-all hover:scale-[1.02] active:scale-[0.99] flex flex-col justify-between min-h-[140px] text-right cursor-pointer"
          >
            <div className="flex items-center justify-between w-full">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                <HardDrive className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-slate-200 dark:border-slate-700">
                {files.length} {isAr ? 'ملف' : 'files'}
              </span>
            </div>

            <div>
              <h2 className="text-base md:text-lg font-bold text-slate-900 dark:text-white">
                {isAr ? 'شير الشبكة والمجلدات' : 'Network Storage'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                {isAr ? 'بوابة الويب وإدارة كل الملفات' : 'WebShare portal & all files'}
              </p>
            </div>
          </button>
        </section>

        {/* ============================================================== */}
        {/* 3. شريط البروتوكولات والمشغلات (DEDICATED PROTOCOLS & PLAYERS BAR) */}
        {/* ============================================================== */}
        <section className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-5">
          {/* Header of the Protocols & Players Dock */}
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800/80 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm md:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{isAr ? 'شريط البروتوكولات والمشغلات' : 'Protocols & Players Hub'}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                    Gharb Core
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAr ? 'تحكم فوري في بروتوكولات الشبكة ومشغلات الوسائط المدمجة' : 'Real-time protocol daemon toggles & native media launchers'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-500 dark:text-slate-400">{isAr ? 'البروتوكولات النشطة:' : 'Active:'}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-200 dark:border-emerald-800">
                {protocols.filter((p) => p.status === 'active').length} / {protocols.length}
              </span>
            </div>
          </div>

          {/* Row A: شريط البروتوكولات (Network Protocols Suite) */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between flex-wrap gap-1">
              <span className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400">
                <Server className="w-3.5 h-3.5" />
                <span>{isAr ? 'بروتوكولات الاتصال والنقل المتاحة:' : 'Network Protocols Suite:'}</span>
              </span>
              <span className="text-[11px] text-slate-500 font-normal">
                {isAr ? 'انقر على البروتوكول للتعديل أو نسخ الرابط' : 'Click protocol for ports & credentials'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {protocols.map((proto) => {
                const isActive = proto.status === 'active';
                return (
                  <div
                    key={proto.id}
                    onClick={() => setActiveProtocolModal(proto)}
                    className={`relative p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 hover:scale-[1.02] ${
                      isActive
                        ? 'bg-slate-50 dark:bg-slate-950/90 border-slate-200 dark:border-slate-700/80 hover:border-cyan-500/60 shadow-md'
                        : 'bg-slate-100/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800/60 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500 dark:bg-emerald-400 shadow-sm shadow-emerald-400/50 animate-pulse' : 'bg-slate-400 dark:bg-slate-600'}`} />
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        :{proto.port}
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {isAr ? proto.nameAr : proto.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {proto.speedRating}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800/80">
                      <span className="text-[10px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline">
                        {isAr ? 'إعدادات' : 'Config'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleProtocol(proto.id);
                        }}
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                          isActive
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isActive ? (isAr ? 'شغال' : 'ON') : (isAr ? 'معطل' : 'OFF')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Row B: شريط المشغلات (Embedded Media Players Suite) */}
          <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-800/60">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between flex-wrap gap-1">
              <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isAr ? 'مشغلات الوسائط المدمجة:' : 'Integrated Media Players:'}</span>
              </span>
              <span className="text-[11px] text-slate-500 font-normal">
                {isAr ? 'تشغيل فوري عالي الدقة دون برامج خارجية' : 'Native streaming & instant hardware accelerated playback'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {/* 1. مشغل الفيديو */}
              <button
                type="button"
                onClick={() => {
                  const sampleVideo = files.find((f) => f.category === 'video' || f.category === 'videos') || files[1];
                  setActiveVideoFile(sampleVideo);
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-cyan-50/70 dark:bg-gradient-to-tr dark:from-cyan-950/40 dark:to-slate-950 border border-cyan-200 dark:border-cyan-800/50 hover:border-cyan-500 dark:hover:border-cyan-400 text-right transition-all group cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {isAr ? 'مشغل الفيديو 4K' : '4K Video Player'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isAr ? 'دعم الترجمة والأبعاد' : 'Subtitles & Controls'}
                  </div>
                </div>
              </button>

              {/* 2. مشغل الصوتيات */}
              <button
                type="button"
                onClick={() => {
                  const sampleAudio = files.find((f) => f.category === 'audio' || f.category === 'music') || files[2];
                  setActiveAudioFile(sampleAudio);
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-purple-50/70 dark:bg-gradient-to-tr dark:from-purple-950/40 dark:to-slate-950 border border-purple-200 dark:border-purple-800/50 hover:border-purple-500 dark:hover:border-purple-400 text-right transition-all group cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Music className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {isAr ? 'مشغل الصوتيات' : 'Audio Player'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isAr ? 'موجات صوتية وقوائم' : 'Equalizer & Playlist'}
                  </div>
                </div>
              </button>

              {/* 3. عارض الصور */}
              <button
                type="button"
                onClick={() => {
                  const sampleImg = files.find((f) => f.category === 'photos');
                  if (sampleImg?.url) setPreviewImage(sampleImg.url);
                  else setActiveCategory('photos');
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-emerald-50/70 dark:bg-gradient-to-tr dark:from-emerald-950/40 dark:to-slate-950 border border-emerald-200 dark:border-emerald-800/50 hover:border-emerald-500 dark:hover:border-emerald-400 text-right transition-all group cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {isAr ? 'عارض الصور' : 'Photo Gallery'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isAr ? 'تكبير وعرض الشرائح' : 'Zoom & Lightbox'}
                  </div>
                </div>
              </button>

              {/* 4. عارض الكتب والمستندات */}
              <button
                type="button"
                onClick={() => {
                  const sampleDoc = files.find((f) => f.category === 'docs');
                  setActiveCategory('docs');
                  if (sampleDoc) {
                    setActiveDocFile(sampleDoc);
                  }
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-amber-50/70 dark:bg-gradient-to-tr dark:from-amber-950/40 dark:to-slate-950 border border-amber-200 dark:border-amber-800/50 hover:border-amber-500 dark:hover:border-amber-400 text-right transition-all group cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {isAr ? 'قارئ المستندات' : 'Doc / PDF Reader'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isAr ? 'تصفح ملفات PDF والكتب' : 'PDF & Text Reader'}
                  </div>
                </div>
              </button>

              {/* 5. مشغل البث المباشر المحلي */}
              <button
                type="button"
                onClick={() => {
                  const streamVideo: SharedFile = {
                    id: 'live-stream',
                    name: isAr ? 'بث القناة المحلية للشبكة (Live HLS)' : 'Local Intranet Live Stream',
                    size: 0,
                    sizeFormatted: 'Live HD',
                    category: 'video',
                    extension: 'M3U8',
                    date: isAr ? 'مباشر' : 'Live',
                    resolution: '1080p 60fps',
                    iconType: 'video',
                    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
                  };
                  setActiveVideoFile(streamVideo);
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-rose-50/70 dark:bg-gradient-to-tr dark:from-rose-950/40 dark:to-slate-950 border border-rose-200 dark:border-rose-800/50 hover:border-rose-500 dark:hover:border-rose-400 text-right transition-all group col-span-2 sm:col-span-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Radio className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    <span>{isAr ? 'مشغل البث المباشر' : 'Live Stream'}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isAr ? 'IPTV وقنوات الشبكة' : 'IPTV & RTSP Local'}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 4. شريط سرعة النقل وحالة الشبكة والاتصال الحي (LIVE STATUS & NETWORK MONITOR) */}
        {/* ============================================================== */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-4 text-xs font-mono shadow-sm">
          <div className="flex items-center gap-4 flex-wrap">
            {/* Live Express Server Status + Latency */}
            <div className="flex items-center gap-2">
              <span
                className={`p-1.5 rounded-lg ${
                  serverStatus.state === 'online'
                    ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                    : serverStatus.state === 'checking'
                    ? 'bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
                    : 'bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400'
                }`}
              >
                <Server className="w-4 h-4" />
              </span>
              <div>
                <span className="text-slate-500 block text-[10px] font-sans">
                  {isAr ? 'حالة الخادم وزمن الاستجابة:' : 'Server Status & Latency:'}
                </span>
                <span
                  className={`font-bold tabular-nums flex items-center gap-1.5 ${
                    serverStatus.state === 'online'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : serverStatus.state === 'checking'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <span>
                    {serverStatus.state === 'online'
                      ? isAr
                        ? 'متصل (Express)'
                        : 'Connected'
                      : serverStatus.state === 'checking'
                      ? isAr
                        ? 'جاري الفحص...'
                        : 'Checking...'
                      : isAr
                      ? 'غير متصل'
                      : 'Offline'}
                  </span>
                  {serverStatus.latencyMs !== null && (
                    <span className="text-slate-700 dark:text-slate-300 font-mono">
                      • {serverStatus.latencyMs} ms
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="hidden sm:block h-6 w-px bg-slate-200 dark:bg-slate-800" />

            {/* Network IP */}
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400">
                <Wifi className="w-4 h-4" />
              </span>
              <div>
                <span className="text-slate-500 block text-[10px] font-sans">{isAr ? 'عنوان الشبكة (IP):' : 'Network IP:'}</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {localIp}
                </span>
              </div>
            </div>

            <div className="hidden md:block h-6 w-px bg-slate-200 dark:bg-slate-800" />

            {/* Published Server Files Count */}
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                <HardDrive className="w-4 h-4" />
              </span>
              <div>
                <span className="text-slate-500 block text-[10px] font-sans">
                  {isAr ? 'الملفات المنشورة:' : 'Published Files:'}
                </span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {serverStatus.publishedFilesCount} {isAr ? 'ملف على الخادم' : 'on server'}
                </span>
              </div>
            </div>

            {/* Active Upload Progress (when uploading via shareService) */}
            {activeUploadProgress !== null && (
              <>
                <div className="hidden lg:block h-6 w-px bg-slate-200 dark:bg-slate-800" />
                <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-bold tabular-nums">
                  <ArrowUpFromLine className="w-4 h-4 animate-bounce" />
                  <span>
                    {isAr ? `رفع للخادم: ${activeUploadProgress}%` : `Uploading: ${activeUploadProgress}%`}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshServerTelemetry(true)}
              className="px-3 py-1.5 rounded-xl text-xs font-sans font-semibold border bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title={isAr ? 'فحص وتحديث حالة الخادم' : 'Refresh Server Telemetry'}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400 ${
                  serverStatus.state === 'checking' ? 'animate-spin' : ''
                }`}
              />
              <span>{isAr ? 'فحص الاتصال' : 'Ping'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTabSection(activeTabSection === 'radar' ? 'files' : 'radar')}
              className={`px-3 py-1.5 rounded-xl text-xs font-sans font-semibold border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                activeTabSection === 'radar'
                  ? 'bg-cyan-50 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-700'
                  : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
              <span>{isAr ? 'رادار الأجهزة القريبة' : 'Nearby Radar'}</span>
            </button>
          </div>
        </section>

        {/* Mobile Search Bar */}
        <div className="md:hidden">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'بحث في الملفات والتطبيقات...' : 'Search files & apps...'}
              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pr-9 pl-4 py-2.5 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* ============================================================== */}
        {/* 5. RADAR & NEARBY PEERS VIEW (When activated) */}
        {/* ============================================================== */}
        {activeTabSection === 'radar' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-500 dark:text-cyan-400 animate-spin-slow" />
                  <span>{isAr ? 'رادار اكتشاف الأجهزة عبر الشبكة المحلية' : 'Local Network Peer Radar'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'انقر على أي جهاز لإرسال الملفات أو اختبار سرعة الاستجابة' : 'Tap any device to beam selected files'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTabSection('files')}
                className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                {isAr ? 'إغلاق الرادار' : 'Close Radar'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {devices.map((dev) => (
                <div
                  key={dev.id}
                  onClick={() => {
                    ensurePermissionsThenRun('send', () => {
                      if (selectedFilesList.length > 0) {
                        handleStartTransfer(dev, selectedFilesList);
                      } else {
                        setTransferModalMode('send');
                      }
                    });
                  }}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 transition-all cursor-pointer flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-2xl ${dev.avatarBg} text-white flex items-center justify-center font-bold shadow-md group-hover:scale-105 transition-transform`}>
                      {dev.type === 'phone' && <Smartphone className="w-5 h-5" />}
                      {dev.type === 'laptop' && <Laptop className="w-5 h-5" />}
                      {dev.type === 'tv' && <Tv className="w-5 h-5" />}
                      {dev.type === 'server' && <HardDrive className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">
                        {dev.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                        <span>{dev.ip}</span>
                        <span>•</span>
                        <span className="text-emerald-600 dark:text-emerald-400">{dev.signalStrength}% {isAr ? 'إشارة' : 'Signal'}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-cyan-600 dark:text-cyan-400 group-hover:bg-cyan-500 group-hover:text-white dark:group-hover:text-slate-950 transition-colors"
                    title={isAr ? 'إرسال لهذا الجهاز' : 'Send to device'}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* 6. ACTIVE TRANSFERS PANEL (When active or toggled) */}
        {/* ============================================================== */}
        {activeTabSection === 'transfers' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-cyan-500 dark:text-cyan-400" />
                  <span>{isAr ? 'قائمة النقل والتحويلات المباشرة' : 'Active Beam & Transfers Queue'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'متابعة سرعة الرفع والتنزيل ومسار الملفات' : 'Monitor active upload and download progress'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTabSection('files')}
                className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                {isAr ? 'العودة للملفات' : 'Back to files'}
              </button>
            </div>

            <div className="space-y-3">
              {transfers.map((tr) => (
                <div
                  key={tr.id}
                  className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-xl ${
                          tr.type === 'upload'
                            ? 'bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-400'
                            : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {tr.type === 'upload' ? <ArrowUpFromLine className="w-4 h-4" /> : <ArrowDownToLine className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{tr.fileName}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          <span>{tr.peerName}</span>
                          <span>•</span>
                          <span>{tr.fileSizeFormatted}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-left font-mono">
                      <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400">{tr.speed}</span>
                      <span className="text-[10px] text-slate-500 block">{tr.eta}</span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${tr.progress >= 100 ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-cyan-500'}`}
                      style={{ width: `${tr.progress}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>{tr.progress}% {isAr ? 'مكتمل' : 'completed'}</span>
                    {tr.totalChunks && (
                      <span>
                        {isAr ? 'التحقق' : 'Verified'}: {tr.chunksVerified ?? 0}/{tr.totalChunks}
                        {typeof tr.retriesCount === 'number' && tr.retriesCount > 0
                          ? isAr
                            ? ` · استرداد ${tr.retriesCount}`
                            : ` · Recovered ${tr.retriesCount}`
                          : ''}
                        {tr.checksumHex ? ` · SHA256:${tr.checksumHex.slice(0, 8)}` : ''}
                      </span>
                    )}
                    <span className={tr.status === 'completed' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'}>
                      {tr.status === 'completed'
                        ? isAr
                          ? 'تم النقل والتوثيق بنجاح'
                          : 'Verified & Done'
                        : isAr
                        ? 'جاري التحويل والتحقق...'
                        : 'Transferring...'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* 6B. TRANSFER HISTORY PANEL (When toggled) */}
        {/* ============================================================== */}
        {activeTabSection === 'history' && (
          <section className="bg-white dark:bg-slate-950 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4 animate-in fade-in duration-200">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTabSection('files')}
                className="text-xs text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
              >
                {isAr ? 'العودة لمتصفح الملفات' : 'Back to Files'}
              </button>
            </div>
            <HistoryView
              historyRecords={historyRecords}
              lang={lang}
              onClearHistory={() => {
                setHistoryRecords([]);
                showToast(isAr ? 'تم مسح سجل العمليات' : 'History cleared');
              }}
              onDeleteRecord={(id) => setHistoryRecords((prev) => prev.filter((r) => r.id !== id))}
              onPreviewFile={(record) => {
                const match = files.find((f) => f.name === record.fileName);
                if (match) {
                  handleOpenFile(match);
                } else {
                  setActiveDocFile({
                    id: record.id,
                    name: record.fileName,
                    size: record.fileSize,
                    sizeFormatted: formatBytes(record.fileSize),
                    category: 'docs',
                    extension: record.fileType,
                    date: new Date(record.timestamp).toLocaleDateString(),
                    iconType: 'doc',
                    url: record.blobUrl || record.downloadUrl,
                  });
                }
              }}
              onDownloadFile={(record) => {
                const match = files.find((f) => f.name === record.fileName);
                if (match) {
                  triggerFileDownload(match);
                } else {
                  triggerFileDownload({
                    id: record.id,
                    name: record.fileName,
                    size: record.fileSize,
                    sizeFormatted: formatBytes(record.fileSize),
                    category: record.category,
                    extension: record.fileType,
                    date: '',
                    iconType: 'doc',
                    url: record.downloadUrl || record.blobUrl,
                  });
                }
              }}
            />
          </section>
        )}

        {/* ============================================================== */}
        {/* 7. فئات المحتوى ومتصفح الملفات (CONTENT CATEGORIES & BROWSER) */}
        {/* ============================================================== */}
        <section className="space-y-4">
          {/* Category Tabs & Upload Button */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 max-w-full">
              {[
                { id: 'all', labelAr: 'الكل', labelEn: 'All', icon: <HardDrive className="w-3.5 h-3.5" /> },
                { id: 'apps', labelAr: 'التطبيقات (APK)', labelEn: 'Apps', icon: <Smartphone className="w-3.5 h-3.5" /> },
                { id: 'video', labelAr: 'الفيديو والأفلام', labelEn: 'Videos', icon: <Play className="w-3.5 h-3.5" /> },
                { id: 'audio', labelAr: 'الصوتيات والقرآن', labelEn: 'Audio', icon: <Music className="w-3.5 h-3.5" /> },
                { id: 'photos', labelAr: 'الصور والذكريات', labelEn: 'Photos', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                { id: 'docs', labelAr: 'المستندات والكتب', labelEn: 'Docs', icon: <FileText className="w-3.5 h-3.5" /> },
                { id: 'archives', labelAr: 'الأرشيف (ZIP)', labelEn: 'Archives', icon: <Server className="w-3.5 h-3.5" /> },
              ].map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id as FileCategory)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {tab.icon}
                    <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Upload File, Group QR & Select All */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setInitialGroupCode(undefined);
                  setGroupModalMode('create');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-600/15 hover:bg-purple-600/25 border border-purple-500/40 text-purple-700 dark:text-purple-300 transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isAr ? 'بث QR جماعي' : 'Group QR'}</span>
              </button>

              <button
                type="button"
                onClick={selectAllFiles}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {selectedFileIds.length === filteredFiles.length && filteredFiles.length > 0
                  ? (isAr ? 'إلغاء التحديد' : 'Deselect All')
                  : (isAr ? 'تحديد الكل' : 'Select All')}
              </button>

              <button
                type="button"
                onClick={() => ensurePermissionsThenRun('files', () => fileInputRef.current?.click())}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-600 to-blue-600 hover:opacity-95 text-white shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة ملفات جديدة' : 'Add Files'}</span>
              </button>
            </div>
          </div>

          {/* Selected Files Actions Float Bar + Quick Compression Toolbar */}
          {selectedFileIds.length > 0 && (
            <div className="p-3.5 bg-cyan-50 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 rounded-2xl space-y-3 animate-in slide-in-from-top-2 duration-200">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs text-cyan-900 dark:text-cyan-200">
                  <CheckCircle2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span>{isAr ? `تم تحديد ${selectedFileIds.length} ملف جاهز للمشاركة` : `${selectedFileIds.length} files selected`}</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* زر مشاركة مع القائمة المنبثقة للدفعة */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsBatchShareDropdownOpen(!isBatchShareDropdownOpen)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'مشاركة' : 'Share'}</span>
                    </button>

                    <ShareDropdownMenu
                      isOpen={isBatchShareDropdownOpen}
                      onClose={() => setIsBatchShareDropdownOpen(false)}
                      onSelectMethod={(method) => handleSelectShareMethod(method, selectedFilesList)}
                      targetFileName={`${selectedFilesList.length} ${isAr ? 'ملفات محددة' : 'files'}`}
                      lang={lang}
                      align="right"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => ensurePermissionsThenRun('send', () => setTransferModalMode('send'))}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إرسال مباشر' : 'Beam Direct'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAiModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-700 dark:text-purple-300 font-bold text-xs border border-purple-500/40 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فحص ذكي' : 'AI'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMoveToVault(selectedFilesList)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-700 dark:text-emerald-300 font-bold text-xs border border-emerald-500/40 transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isAr ? 'للخزنة' : 'Vault'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPdfTargetFile(sharedFileToTransferFile(selectedFilesList[0]))}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 font-bold text-xs border border-amber-500/40 transition-colors"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInitialGroupCode(undefined);
                      setGroupModalMode('create');
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-700 dark:text-purple-300 font-bold text-xs border border-purple-500/40 transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{isAr ? 'بث QR جماعي' : 'Group QR'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedFileIds([])}
                    className="p-1.5 rounded-lg text-cyan-600 dark:text-cyan-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Media Compression Toolbar inside Selection Float Bar */}
              <MediaCompressionBar
                files={selectedFilesList}
                lang={lang}
                variant="float"
                onCompressedComplete={handleMediaCompressed}
              />
            </div>
          )}

          {/* Files & Visual Media Gallery Grid */}
          <div
            className={`grid gap-3 ${
              activeCategory === 'video' || activeCategory === 'photos'
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {filteredFiles.map((file) => {
              const isSelected = selectedFileIds.includes(file.id);
              const isVisualMedia =
                file.category === 'video' ||
                file.category === 'videos' ||
                file.category === 'photos';

              if (isVisualMedia) {
                return (
                  <MediaGalleryCard
                    key={file.id}
                    file={file}
                    isSelected={isSelected}
                    isExtracting={extractingThumbIds.includes(file.id)}
                    lang={lang}
                    isShareDropdownOpen={openShareDropdownFileId === file.id}
                    onToggleSelect={toggleFileSelection}
                    onOpenFile={handleOpenFile}
                    onToggleShareDropdown={setOpenShareDropdownFileId}
                    onSelectShareMethod={handleSelectShareMethod}
                  />
                );
              }

              const isPlayable =
                file.category === 'audio' ||
                file.category === 'music';
              return (
                <div
                  key={file.id}
                  onClick={() => toggleFileSelection(file.id)}
                  className={`relative p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 text-right group ${
                    isSelected
                      ? 'bg-cyan-50 dark:bg-cyan-950/30 border-cyan-500 shadow-md shadow-cyan-500/10'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Icon based on category */}
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 text-cyan-600 dark:text-cyan-400 group-hover:scale-105 transition-transform">
                        {(file.category === 'audio' || file.category === 'music') && <Music className="w-5 h-5" />}
                        {file.category === 'apps' && <Smartphone className="w-5 h-5" />}
                        {file.category === 'docs' && <FileText className="w-5 h-5" />}
                        {(file.category === 'archives' || file.category === 'all') && <Server className="w-5 h-5" />}
                      </div>

                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
                          {file.name}
                        </h4>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                          <span>{file.sizeFormatted}</span>
                          <span>•</span>
                          <span>{file.extension}</span>
                        </div>
                      </div>
                    </div>

                    {/* Selection Indicator Checkbox */}
                    <div
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-cyan-500 border-cyan-500 text-slate-950'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 group-hover:border-slate-400 dark:group-hover:border-slate-500'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>

                  {/* Metadata & Quick Action Strip */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px]">
                    <span className="text-slate-500 text-[10px] truncate max-w-[110px]">
                      {file.duration || file.resolution || file.date}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {/* Play / Open / Download action */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenFile(file);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950 hover:bg-cyan-100 dark:hover:bg-cyan-900 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60 font-semibold text-[10px] flex items-center gap-1 transition-colors"
                      >
                        {isPlayable ? (
                          <Play className="w-3 h-3 fill-current" />
                        ) : file.category === 'docs' ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>
                          {isPlayable
                            ? (isAr ? 'تشغيل' : 'Play')
                            : file.category === 'docs'
                            ? (isAr ? 'قراءة' : 'Read')
                            : (isAr ? 'تنزيل' : 'Get')}
                        </span>
                      </button>

                      {/* زر مشاركة مع القائمة المنبثقة Dropdown Menu */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenShareDropdownFileId(openShareDropdownFileId === file.id ? null : file.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg border font-semibold text-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                            openShareDropdownFileId === file.id
                              ? 'bg-cyan-500 text-slate-950 border-cyan-500 shadow-sm'
                              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                          }`}
                          title={isAr ? 'مشاركة عبر البلوتوث، الواي فاي، أو رمز QR' : 'Share via Bluetooth, Wi-Fi, or QR Code'}
                        >
                          <Share2 className="w-3 h-3" />
                          <span>{isAr ? 'مشاركة' : 'Share'}</span>
                        </button>

                        <ShareDropdownMenu
                          isOpen={openShareDropdownFileId === file.id}
                          onClose={() => setOpenShareDropdownFileId(null)}
                          onSelectMethod={(method) => handleSelectShareMethod(method, [file])}
                          targetFileName={file.name}
                          lang={lang}
                          align="left"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredFiles.length === 0 && (
            <div className="py-12 text-center bg-white dark:bg-slate-900/50 rounded-3xl border border-slate-200 dark:border-slate-800/80 p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {isAr ? 'لا توجد ملفات مطابقة للبحث' : 'No matching files found'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {isAr ? 'يمكنك الضغط على زر (إضافة ملفات جديدة) لرفعها إلى سيرفر الشير' : 'Click Add Files to upload files to Share Hub'}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
              >
                {isAr ? 'رفع ملف الآن' : 'Upload File Now'}
              </button>
            </div>
          )}
        </section>

        {/* ============================================================== */}
        {/* 8. FOOTER INFO & COMPLETE PROJECT ARCHIVE EXPORT */}
        {/* ============================================================== */}
        <footer className="pt-8 pb-4 text-center text-xs text-slate-500 border-t border-slate-200 dark:border-slate-800/60 space-y-3">
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={isDownloadingBundle}
              onClick={() => {
                soundEffects.playClick();
                handleDownloadCompleteBundle();
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs shadow-md transition-colors whitespace-nowrap"
            >
              <Archive className="w-4 h-4 shrink-0" />
              <span>
                {isDownloadingBundle
                  ? isAr
                    ? 'جاري تجهيز الحزمة المضغوطة...'
                    : 'Packaging ZIP Bundle...'
                  : isAr
                  ? 'تنزيل حزمة التطبيق الكاملة (ZIP)'
                  : 'Download Complete App (ZIP)'}
              </span>
            </button>
            <a
              href="/api/download/android-project"
              download="GharbShare_Android_Project.zip"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'سورس كود أندرويد (ZIP)' : 'Android Source (ZIP)'}</span>
            </a>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{isAr ? 'المصدر الكامل + حزمة dist الجاهزة' : 'Full Source + Ready dist Bundle'}</span>
            {bundleInfo?.ready && bundleInfo.sizeBytes > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(bundleInfo.sizeBytes)}</span>
              </>
            )}
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-slate-600 dark:text-slate-400">
              {isAr ? 'تطبيق غارب شار - Gharb Share © 2026' : 'Gharb Share Application © 2026'}
            </p>
            <p className="text-[11px]">
              {isAr ? 'جميع بروتوكولات الاتصال والمشغلات مجهزة للعمل على الشبكات المحلية والواي فاي المباشر' : 'All network protocols & media players configured for local network and Wi-Fi Direct'}
            </p>
          </div>
        </footer>
      </main>

      {/* ============================================================== */}
      {/* 9. MODALS & FLOATING PLAYERS */}
      {/* ============================================================== */}
      {/* Drawer Menu */}
      <DrawerMenu
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        ipAddress={localIp}
        onSelectProtocol={(proto) => setActiveSimulatorMode(proto)}
        onOpenPhoneClone={() => setShowPhoneClone(true)}
        onOpenOfflineChat={() => setShowOfflineChat(true)}
        onOpenFtpServer={() => setShowFtpServer(true)}
        onOpenVault={() => setShowVault(true)}
        onOpenPdfConverter={() =>
          setPdfTargetFile(
            selectedFilesList[0] ? sharedFileToTransferFile(selectedFilesList[0]) : null
          )
        }
        onOpenCleaner={() => setShowCleaner(true)}
        onOpenPermissions={() => setShowPermissions(true)}
        onOpenDiagnostics={() => setShowDiagnostics(true)}
        onOpenSoftAp={() => setShowSoftAp(true)}
        onOpenHistory={() => setActiveTabSection('history')}
        onOpenAiAssistant={() => setShowAiModal(true)}
        onOpenGroupBroadcast={() => {
          setInitialGroupCode(undefined);
          setGroupModalMode('create');
        }}
        bundleInfo={bundleInfo}
        isDownloadingBundle={isDownloadingBundle}
        onDownloadBundle={handleDownloadCompleteBundle}
      />

      {/* Protocol Compatibility Simulator */}
      {activeSimulatorMode && (
        <ProtocolSimulatorView
          mode={activeSimulatorMode}
          onClose={() => setActiveSimulatorMode(null)}
          onOpenSend={() => {
            setActiveSimulatorMode(null);
            ensurePermissionsThenRun('send', () => {
              if (selectedFilesList.length === 0) {
                setSelectedFileIds(files.length > 0 ? [files[0].id] : []);
              }
              setTransferModalMode('send');
            });
          }}
          onOpenReceive={() => {
            setActiveSimulatorMode(null);
            ensurePermissionsThenRun('receive', () => setTransferModalMode('receive'));
          }}
          onOpenGroup={() => {
            setActiveSimulatorMode(null);
            setGroupModalMode('create');
          }}
          onOpenChat={() => {
            setActiveSimulatorMode(null);
            setShowOfflineChat(true);
          }}
          onOpenClone={() => {
            setActiveSimulatorMode(null);
            setShowPhoneClone(true);
          }}
          onOpenFtp={() => {
            setActiveSimulatorMode(null);
            setShowFtpServer(true);
          }}
        />
      )}

      {/* Video Player Modal */}
      {activeVideoFile && (
        <VideoPlayerModal
          file={activeVideoFile}
          playlist={files}
          onSelectVideo={(vf) => setActiveVideoFile(vf)}
          onClose={() => setActiveVideoFile(null)}
          lang={lang}
        />
      )}

      {/* Audio Player Drawer */}
      {activeAudioFile && (
        <AudioPlayerDrawer
          file={activeAudioFile}
          playlist={files}
          onSelectTrack={(af) => setActiveAudioFile(af)}
          onClose={() => setActiveAudioFile(null)}
          lang={lang}
        />
      )}

      {/* Document Reader Modal */}
      {activeDocFile && (
        <DocumentReaderModal
          file={activeDocFile}
          onClose={() => setActiveDocFile(null)}
          onConvertToPdf={(f) => {
            setActiveDocFile(null);
            setPdfTargetFile(sharedFileToTransferFile(f));
          }}
          onAnalyzeWithAi={(f) => {
            setActiveDocFile(null);
            setSelectedFileIds([f.id]);
            setShowAiModal(true);
          }}
          lang={lang}
        />
      )}

      {/* Protocol Configuration Modal */}
      {activeProtocolModal && (
        <ProtocolModal
          protocol={activeProtocolModal}
          onClose={() => setActiveProtocolModal(null)}
          onToggleStatus={handleToggleProtocol}
          lang={lang}
          localIp={localIp}
          onOpenFtpModal={() => setShowFtpServer(true)}
          onOpenWebShareModal={() => setShowWebShareModal(true)}
        />
      )}

      {/* Send & Receive Transfer Modal */}
      {transferModalMode && (
        <TransferModal
          mode={transferModalMode}
          selectedFiles={selectedFilesList.length > 0 ? selectedFilesList : [files[0]]}
          nearbyDevices={devices}
          initialPinCode={initialRoomPin}
          onClose={() => {
            setTransferModalMode(null);
            setInitialRoomPin(undefined);
          }}
          onStartTransfer={handleStartTransfer}
          onFilesCompressed={handleMediaCompressed}
          onFileReceived={(info, senderName) => {
            const cat = detectCategory(info.name, info.type);
            const normalizedCat: FileCategory =
              cat === 'videos' ? 'video' : cat === 'music' ? 'audio' : cat;
            const ext = (info.name.split('.').pop() || 'FILE').toUpperCase();
            const receivedItem: SharedFile = {
              id: `rx-${info.id}`,
              serverFileId: info.id,
              name: info.name,
              size: info.size,
              sizeFormatted: formatBytes(info.size),
              category: normalizedCat,
              extension: ext,
              date: isAr ? 'مستلم الآن' : 'Received now',
              url: info.downloadUrl,
              thumbnailUrl: normalizedCat === 'photos' ? info.downloadUrl : undefined,
              iconType: normalizedCat === 'photos' ? 'image' : normalizedCat === 'video' ? 'video' : 'doc',
              downloadCount: 0,
            };
            setFiles((prev) =>
              prev.some((f) => f.serverFileId === info.id) ? prev : [receivedItem, ...prev]
            );
            setHistoryRecords((prev) => [
              createTransferHistoryRecord(receivedItem, senderName, 'received', 61.5),
              ...prev,
            ]);
            showToast(
              isAr ? `تم استلام الملف: ${info.name}` : `Received file: ${info.name}`
            );
          }}
          lang={lang}
        />
      )}

      {/* Web Share QR Modal */}
      {showWebShareModal && (
        <WebShareModal
          onClose={() => setShowWebShareModal(false)}
          lang={lang}
          localIp={localIp}
          onServerFilesUpdated={syncServerFiles}
        />
      )}

      {/* Bluetooth Transfer Modal */}
      {bluetoothModalFiles && (
        <BluetoothModal
          files={bluetoothModalFiles}
          onClose={() => setBluetoothModalFiles(null)}
          lang={lang}
          onTransferComplete={(deviceName, sentFiles) => {
            const recs = sentFiles.map((f) =>
              createTransferHistoryRecord(f, `${deviceName} (Bluetooth)`, 'sent', 2.4)
            );
            setHistoryRecords((prev) => [...recs, ...prev]);
            showToast(
              isAr
                ? `تم إرسال ${sentFiles.length} ملف عبر البلوتوث إلى ${deviceName}`
                : `Sent ${sentFiles.length} file(s) via Bluetooth to ${deviceName}`
            );
          }}
        />
      )}

      {/* File QR Code Modal */}
      {fileQRModalFiles && (
        <FileQRModal
          files={fileQRModalFiles}
          onClose={() => setFileQRModalFiles(null)}
          lang={lang}
          onFileUploaded={(localId, serverFileId) => {
            setFiles((prev) =>
              prev.map((f) => (f.id === localId ? { ...f, serverFileId } : f))
            );
          }}
        />
      )}

      {/* Phone Clone */}
      {showPhoneClone && (
        <PhoneCloneModal
          onClose={() => setShowPhoneClone(false)}
          files={files}
          vaultFiles={vaultFiles}
          historyRecords={historyRecords}
          onStartBeamTransfer={() => {
            ensurePermissionsThenRun('send', () => {
              if (selectedFilesList.length === 0 && files.length > 0) {
                setSelectedFileIds([files[0].id]);
              }
              setTransferModalMode('send');
            });
          }}
        />
      )}

      {/* Offline Chat */}
      {showOfflineChat && <OfflineChatModal onClose={() => setShowOfflineChat(false)} />}

      {/* FTP Server */}
      {showFtpServer && <FtpServerModal onClose={() => setShowFtpServer(false)} ipAddress={localIp} />}

      {/* SoftAP Modal */}
      {showSoftAp && (
        <SoftApModal
          onClose={() => setShowSoftAp(false)}
          deviceName="Gharb Share Station"
          gatewayIp={localIp}
        />
      )}

      {/* Encrypted Vault */}
      {showVault && (
        <VaultModal
          onClose={() => setShowVault(false)}
          vaultFiles={vaultFiles}
          onRemoveFromVault={(fileId) => {
            const item = vaultFiles.find((v) => v.id === fileId);
            setVaultFiles((prev) => prev.filter((v) => v.id !== fileId));
            if (item) {
              setFiles((prev) => [transferFileToSharedFile(item), ...prev]);
            }
          }}
          onOpenFile={(tf) => {
            setShowVault(false);
            handleOpenFile(transferFileToSharedFile(tf));
          }}
          onAddFilesToVault={(rawFiles) => {
            const added: TransferFile[] = rawFiles.map((f, i) => ({
              id: `vault-${Date.now()}-${i}`,
              name: f.name,
              size: f.size,
              type: f.type,
              category: detectCategory(f.name, f.type),
              previewUrl: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined,
              url: URL.createObjectURL(f),
              isVault: true,
            }));
            setVaultFiles((prev) => [...added, ...prev]);
          }}
        />
      )}

      {/* PDF Converter */}
      {pdfTargetFile !== undefined && (
        <PdfConverterModal
          onClose={() => setPdfTargetFile(undefined)}
          targetFile={pdfTargetFile}
          lang={lang}
          onPdfCreated={(createdFile, publishedOnServer) => {
            setFiles((prev) => {
              const filtered = prev.filter((f) => f.id !== createdFile.id && f.name !== createdFile.name);
              return [createdFile, ...filtered];
            });
            if (publishedOnServer) {
              refreshServerTelemetry(false);
            }
          }}
        />
      )}

      {/* Storage Cleaner */}
      {showCleaner && <StorageCleanerModal onClose={() => setShowCleaner(false)} />}

      {/* Live Diagnostic & Self-Test Lab */}
      {showDiagnostics && (
        <DiagnosticLabModal
          onClose={() => setShowDiagnostics(false)}
          protocols={protocols}
          files={files}
          lang={lang}
        />
      )}

      {/* Dynamic Automatic Permission Manager */}
      {showPermissions && (
        <PermissionsModal
          lang={lang}
          requiredForAction={pendingPermissionContext?.action || null}
          onContinueAction={() => {
            const resume = pendingPermissionContext?.resumeFn;
            setShowPermissions(false);
            setPendingPermissionContext(null);
            resume?.();
          }}
          onClose={() => {
            setShowPermissions(false);
            setPendingPermissionContext(null);
          }}
        />
      )}

      {/* Camera Instant Capture & Live QR Scanner */}
      {showCameraCapture && (
        <CameraCaptureModal
          lang={lang}
          onClose={() => setShowCameraCapture(false)}
          onQrRoomDetected={(detected) => {
            setShowCameraCapture(false);
            if (detected.kind === 'room') {
              setInitialRoomPin(detected.code);
              setTransferModalMode('send');
            } else {
              setInitialGroupCode(detected.code);
              setGroupModalMode('join');
            }
            showToast(
              isAr ? `تم رصد رمز اقتران #${detected.code}` : `Detected pairing #${detected.code}`
            );
          }}
          onSendCapturedFile={(tf) => {
            const sf = transferFileToSharedFile(tf);
            setFiles((prev) => [sf, ...prev]);
            setSelectedFileIds([sf.id]);
            setShowCameraCapture(false);
            setTransferModalMode('send');
          }}
        />
      )}

      {/* Unified QR Group Broadcast */}
      {groupModalMode && (
        <GroupShareModal
          mode={groupModalMode}
          lang={lang}
          availableFiles={files}
          selectedFiles={selectedFilesList}
          initialGroupCode={initialGroupCode}
          onClose={() => {
            setGroupModalMode(null);
            setInitialGroupCode(undefined);
          }}
          onFileUploaded={(localId, serverFileId) => {
            setFiles((prev) =>
              prev.map((f) => (f.id === localId ? { ...f, serverFileId } : f))
            );
          }}
          onRecordHistory={(file, peerName, direction) => {
            const rec = createTransferHistoryRecord(file, peerName, direction, 56.4);
            setHistoryRecords((prev) => [rec, ...prev]);
          }}
          onBroadcastToGroup={(code, sharedFile) => {
            const targets = sharedFile
              ? [sharedFile]
              : selectedFilesList.length > 0
              ? selectedFilesList
              : [files[0]];
            const groupPeer: PeerDevice = {
              id: `group-${code}`,
              name: isAr ? `بث QR جماعي #${code}` : `QR Group #${code}`,
              type: 'phone',
              os: 'Android',
              ip: 'P2P Mesh',
              status: 'connected',
              signalStrength: 100,
              lastSeen: isAr ? 'نشط' : 'Active',
              avatarBg: 'bg-gradient-to-tr from-purple-600 to-indigo-600',
            };
            setGroupModalMode(null);
            setInitialGroupCode(undefined);
            handleStartTransfer(groupPeer, targets);
          }}
        />
      )}

      {/* AI File Inspector */}
      {showAiModal && (
        <AiAssistantModal
          selectedFiles={(selectedFilesList.length > 0 ? selectedFilesList : files.slice(0, 3)).map(
            sharedFileToTransferFile
          )}
          onClose={() => setShowAiModal(false)}
        />
      )}

      {/* Interactive Photo Lightbox Preview */}
      {previewImage && (
        <PhotoLightboxModal
          imageUrl={previewImage}
          photos={files}
          onChangeImage={setPreviewImage}
          onSharePhoto={(pf) => handleSelectShareMethod('qr', [pf])}
          onClose={() => setPreviewImage(null)}
          lang={lang}
        />
      )}

      {/* Persistent Bottom 3-Button Navigation & Media Control Bar */}
      <BottomControlBar
        lang={lang}
        hasOpenMediaOrModal={hasOpenOverlay}
        activeMediaKind={activeMediaKind}
        activeMediaFile={activeMediaFile}
        isOptionsOpen={isBottomOptionsOpen}
        onToggleOptions={() => setIsBottomOptionsOpen((prev) => !prev)}
        onCloseOptions={() => setIsBottomOptionsOpen(false)}
        onBack={handleBottomBack}
        onCloseAllAndHome={handleCloseAllAndHome}
        onDownloadMedia={(targetFile) => {
          triggerFileDownload(targetFile);
          showToast(isAr ? `بدأ تنزيل ${targetFile.name}` : `Downloading ${targetFile.name}`);
        }}
        onShareMediaMethod={(method, targetFile) => {
          handleSelectShareMethod(method, [targetFile]);
        }}
        onConvertToPdf={(targetFile) => {
          setActiveVideoFile(null);
          setPreviewImage(null);
          setActiveDocFile(null);
          setPdfTargetFile(
            targetFile
              ? sharedFileToTransferFile(targetFile)
              : selectedFilesList[0]
              ? sharedFileToTransferFile(selectedFilesList[0])
              : null
          );
        }}
        onOpenSend={() => {
          handleCloseAllAndHome();
          ensurePermissionsThenRun('send', () => setTransferModalMode('send'));
        }}
        onOpenWebShare={() => {
          handleCloseAllAndHome();
          setShowWebShareModal(true);
        }}
        onOpenVault={() => {
          handleCloseAllAndHome();
          setShowVault(true);
        }}
        onOpenDrawer={() => {
          setIsBottomOptionsOpen(false);
          setIsDrawerOpen(true);
        }}
        onOpenGroupBroadcast={() => {
          handleCloseAllAndHome();
          setInitialGroupCode(undefined);
          setGroupModalMode('create');
        }}
        isDownloadingBundle={isDownloadingBundle}
        onDownloadBundle={handleDownloadCompleteBundle}
      />
    </div>
  );
};
