export type FileCategory = 'all' | 'apps' | 'video' | 'videos' | 'audio' | 'music' | 'photos' | 'docs' | 'archives' | 'downloads' | 'vault';

export interface SharedFile {
  id: string;
  name: string;
  size: number; // in bytes
  sizeFormatted: string;
  category: FileCategory;
  extension: string;
  date: string;
  url?: string;
  thumbnailUrl?: string;
  duration?: string;
  resolution?: string;
  iconType: string;
  downloadCount?: number;
  serverFileId?: string;
  content?: string;
}

export interface NetworkProtocol {
  id: 'http' | 'ftp' | 'webdav' | 'smb' | 'webrtc' | 'dlna';
  name: string;
  nameAr: string;
  port: number;
  protocolPrefix: string;
  status: 'active' | 'inactive' | 'configuring';
  description: string;
  descriptionAr: string;
  speedRating: string;
  activeConnections: number;
  color: string;
}

export interface PeerDevice {
  id: string;
  name: string;
  type: 'phone' | 'laptop' | 'tv' | 'server';
  os: 'Android' | 'iOS' | 'Windows' | 'macOS' | 'Linux' | 'SmartTV';
  ip: string;
  status: 'available' | 'connected' | 'transferring' | 'offline';
  signalStrength: number; // percentage 0-100
  lastSeen: string;
  avatarBg: string;
}

export interface ActiveTransfer {
  id: string;
  fileName: string;
  fileSize: number;
  fileSizeFormatted: string;
  progress: number; // 0-100
  speed: string; // e.g. "18.4 MB/s"
  type: 'upload' | 'download';
  peerName: string;
  status: 'transferring' | 'completed' | 'paused' | 'error';
  category: FileCategory;
  eta: string;
  checksumHex?: string;
  chunksVerified?: number;
  totalChunks?: number;
  retriesCount?: number;
  integrityStatus?: 'verifying' | 'verified' | 'recovered';
}

export type MediaPlayerType = 'video' | 'audio' | 'photos' | 'docs' | 'stream';

export type DeviceType = 'android' | 'ios' | 'tablet' | 'pc' | 'mac' | 'web';

export interface DevicePeer {
  id: string;
  name: string;
  deviceType: DeviceType;
  model?: string;
  ip?: string;
  distance?: string;
  signalStrength?: number;
  isOnline: boolean;
}

export interface TransferFile {
  id: string;
  name: string;
  size: number;
  type: string;
  category: FileCategory;
  url?: string;
  blob?: Blob;
  dataBase64?: string;
  previewUrl?: string;
  selected?: boolean;
  date?: string;
  duration?: string;
  isInstalled?: boolean;
  isVault?: boolean;
}

export type TransferStatus = 'queued' | 'transferring' | 'paused' | 'completed' | 'cancelled' | 'failed';
export type TransferDirection = 'sent' | 'received';

export interface TransferRecord {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  category: FileCategory;
  direction: TransferDirection;
  peerName: string;
  peerDevice: DeviceType;
  timestamp: number;
  status: TransferStatus;
  progress: number;
  speedMbps: number;
  downloadUrl?: string;
  blobUrl?: string;
}

export interface AiAnalysisResult {
  summaryAr: string;
  summaryEn: string;
  category: string;
  safetyBadge: string;
  tipsAr: string;
  tipsEn: string;
  isFallback?: boolean;
}

export type ActiveScreen =
  | 'home'
  | 'files_hub'
  | 'photos_tab'
  | 'videos_tab'
  | 'music_tab'
  | 'apps_tab'
  | 'send_selector'
  | 'send_radar'
  | 'receive_qr'
  | 'web_share'
  | 'history'
  | 'vault'
  | 'pdf_converter'
  | 'cleaner'
  | 'permissions';
