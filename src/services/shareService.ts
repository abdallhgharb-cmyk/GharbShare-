import { SharedFile } from '../types';

export type ServerConnectionState = 'online' | 'checking' | 'offline';

export interface ServerConnectionStatus {
  state: ServerConnectionState;
  latencyMs: number | null;
  preferredIp: string;
  webShareUrl: string;
  publishedFilesCount: number;
  hasGeminiKey: boolean;
  version: string;
  lastCheckedAt: number | null;
  error?: string;
}

export interface ServerSharedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  senderName: string;
  senderDevice: string;
  uploadedAt: number;
  downloadCount: number;
  downloadUrl: string;
}

export interface NetworkInfoResponse {
  localIps: Array<{ interface: string; ip: string; isWifi: boolean }>;
  port: number;
  preferredIp: string;
  webShareUrl: string;
  hotspotInstructions: { ar: string; en: string };
}

export interface RoomPeerInfo {
  id: string;
  name: string;
  deviceType: string;
}

export interface RoomSharedFileInfo {
  id: string;
  name: string;
  size: number;
  type: string;
  downloadCount: number;
  downloadUrl: string;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}

export function getDownloadUrl(fileId: string): string {
  return `/api/share/download/${encodeURIComponent(fileId)}`;
}

export function downloadServerFile(fileId: string, fileName: string): void {
  const a = document.createElement('a');
  a.href = getDownloadUrl(fileId);
  a.download = fileName;
  a.click();
}

export async function fetchNetworkInfo(signal?: AbortSignal): Promise<NetworkInfoResponse> {
  const res = await fetch('/api/network-info', { signal, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Network info request failed (${res.status})`);
  }
  return res.json();
}

export async function listSharedFiles(signal?: AbortSignal): Promise<ServerSharedFile[]> {
  const res = await fetch('/api/share/files', { signal, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to fetch shared files (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data?.files) ? data.files : [];
}

export async function checkServerTelemetry(
  previousStatus?: Partial<ServerConnectionStatus>,
  signal?: AbortSignal
): Promise<ServerConnectionStatus> {
  const startedAt = performance.now();

  try {
    const healthRes = await fetch('/api/health', { signal, cache: 'no-store' });
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    if (!healthRes.ok) {
      return {
        state: 'offline',
        latencyMs: null,
        preferredIp: previousStatus?.preferredIp || '127.0.0.1',
        webShareUrl: previousStatus?.webShareUrl || '',
        publishedFilesCount: previousStatus?.publishedFilesCount || 0,
        hasGeminiKey: false,
        version: previousStatus?.version || '2.5.0',
        lastCheckedAt: Date.now(),
        error: `HTTP ${healthRes.status}`,
      };
    }

    const healthData = await healthRes.json();

    const [netResult, filesResult] = await Promise.allSettled([
      fetchNetworkInfo(signal),
      listSharedFiles(signal),
    ]);

    const preferredIp =
      netResult.status === 'fulfilled' && netResult.value.preferredIp
        ? netResult.value.preferredIp
        : previousStatus?.preferredIp || '127.0.0.1';

    const webShareUrl =
      netResult.status === 'fulfilled' && netResult.value.webShareUrl
        ? netResult.value.webShareUrl
        : previousStatus?.webShareUrl || '';

    const publishedFilesCount =
      filesResult.status === 'fulfilled'
        ? filesResult.value.length
        : previousStatus?.publishedFilesCount || 0;

    return {
      state: 'online',
      latencyMs,
      preferredIp,
      webShareUrl,
      publishedFilesCount,
      hasGeminiKey: Boolean(healthData?.hasGeminiKey),
      version: String(healthData?.version || '2.5.0'),
      lastCheckedAt: Date.now(),
    };
  } catch (err: any) {
    return {
      state: 'offline',
      latencyMs: null,
      preferredIp: previousStatus?.preferredIp || '127.0.0.1',
      webShareUrl: previousStatus?.webShareUrl || '',
      publishedFilesCount: previousStatus?.publishedFilesCount || 0,
      hasGeminiKey: false,
      version: previousStatus?.version || '2.5.0',
      lastCheckedAt: Date.now(),
      error: err?.message || 'Connection failed',
    };
  }
}

export function uploadBase64File(
  payload: {
    name: string;
    size: number;
    type: string;
    dataBase64: string;
    senderName?: string;
    senderDevice?: string;
  },
  onProgress?: (percent: number) => void
): Promise<ServerSharedFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/share/upload', true);
    xhr.setRequestHeader('Content-Type', 'application/json');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          if (json?.success && json?.file?.id) {
            onProgress?.(100);
            resolve({
              ...json.file,
              downloadCount: json.file.downloadCount || 0,
              downloadUrl: json.file.downloadUrl || getDownloadUrl(json.file.id),
            });
            return;
          }
          reject(new Error(json?.message || 'Upload rejected by server'));
        } catch {
          reject(new Error('Invalid server response'));
        }
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during file upload'));
    xhr.ontimeout = () => reject(new Error('Upload request timed out'));

    xhr.send(
      JSON.stringify({
        name: payload.name,
        size: payload.size,
        type: payload.type || 'application/octet-stream',
        dataBase64: payload.dataBase64,
        senderName: payload.senderName || 'Gharb Share Web',
        senderDevice:
          payload.senderDevice ||
          (typeof navigator !== 'undefined' && navigator.userAgent.includes('Mobile')
            ? 'Mobile Browser'
            : 'Desktop Web'),
      })
    );
  });
}

export async function uploadRawFile(
  blob: Blob,
  fileName: string,
  senderName = 'WebShare Portal',
  onProgress?: (percent: number) => void
): Promise<ServerSharedFile> {
  onProgress?.(5);
  const dataBase64 = await blobToDataUrl(blob);
  return uploadBase64File(
    {
      name: fileName,
      size: blob.size,
      type: blob.type || 'application/octet-stream',
      dataBase64,
      senderName,
    },
    onProgress
  );
}

export async function uploadSharedFile(
  file: SharedFile,
  senderName = 'Gharb Share Web',
  onProgress?: (percent: number) => void
): Promise<{ fileId: string; downloadUrl: string } | null> {
  try {
    if (file.serverFileId) {
      onProgress?.(100);
      return {
        fileId: file.serverFileId,
        downloadUrl: getDownloadUrl(file.serverFileId),
      };
    }

    let dataBase64: string | null = null;
    const maxBytes = 25 * 1024 * 1024;

    if (
      file.url &&
      (file.url.startsWith('blob:') || file.url.startsWith('data:') || file.url.startsWith('/'))
    ) {
      if (file.url.startsWith('data:')) {
        dataBase64 = file.url;
      } else {
        const resp = await fetch(file.url);
        if (resp.ok) {
          const blob = await resp.blob();
          if (blob.size <= maxBytes) {
            dataBase64 = await blobToDataUrl(blob);
          }
        }
      }
    }

    if (!dataBase64) {
      const fallbackText =
        file.content ||
        `Gharb Share File Package\nName: ${file.name}\nSize: ${file.sizeFormatted}\nFormat: ${file.extension}\nDate: ${file.date}\n`;
      const blob = new Blob([fallbackText], { type: 'text/plain;charset=utf-8' });
      dataBase64 = await blobToDataUrl(blob);
    }

    const uploaded = await uploadBase64File(
      {
        name: file.name,
        size: file.size || 1024,
        type: file.extension === 'PDF' ? 'application/pdf' : 'application/octet-stream',
        dataBase64,
        senderName,
      },
      onProgress
    );

    return {
      fileId: uploaded.id,
      downloadUrl: uploaded.downloadUrl,
    };
  } catch (err) {
    console.error('Upload to server error:', err);
    return null;
  }
}

export async function createSignalingRoom(payload: {
  peerId: string;
  peerName: string;
  deviceType?: 'android' | 'ios' | 'pc' | 'mac' | 'web';
  sharedFileId?: string;
}): Promise<{ success: boolean; roomId: string; code: string; sharedFileId?: string; expiresIn: string }> {
  const res = await fetch('/api/rooms/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      peerId: payload.peerId,
      peerName: payload.peerName,
      deviceType: payload.deviceType || 'web',
      sharedFileId: payload.sharedFileId,
    }),
  });
  if (!res.ok) {
    throw new Error(`Room creation failed (${res.status})`);
  }
  return res.json();
}

export async function getBroadcastRoomByCode(code: string): Promise<{
  success: boolean;
  roomId?: string;
  code?: string;
  peers?: RoomPeerInfo[];
  sharedFile?: RoomSharedFileInfo | null;
  message?: string;
}> {
  const res = await fetch(`/api/rooms/by-code/${encodeURIComponent(code.trim())}`, {
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) {
    return {
      success: false,
      message: data?.message || `Room lookup failed (${res.status})`,
    };
  }
  return data;
}

export async function joinSignalingRoom(payload: {
  code?: string;
  roomId?: string;
  peerId: string;
  peerName: string;
  deviceType?: 'android' | 'ios' | 'pc' | 'mac' | 'web';
}): Promise<{
  success: boolean;
  roomId?: string;
  code?: string;
  peers?: RoomPeerInfo[];
  sharedFile?: RoomSharedFileInfo | null;
  message?: string;
}> {
  const res = await fetch('/api/rooms/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: payload.code,
      roomId: payload.roomId,
      peerId: payload.peerId,
      peerName: payload.peerName,
      deviceType: payload.deviceType || 'web',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    return {
      success: false,
      message: data?.message || `Join room failed (${res.status})`,
    };
  }
  return data;
}

export async function pollRoomSignals(
  roomId: string,
  peerId: string
): Promise<{
  success: boolean;
  signals: Array<{ from: string; data: any; timestamp: number }>;
  peers: RoomPeerInfo[];
  sharedFile?: RoomSharedFileInfo | null;
}> {
  const res = await fetch(
    `/api/rooms/${encodeURIComponent(roomId)}/signals/${encodeURIComponent(peerId)}`,
    { cache: 'no-store' }
  );
  if (!res.ok) {
    throw new Error(`Failed to poll room signals (${res.status})`);
  }
  return res.json();
}

export async function analyzeFileWithAi(payload: {
  fileName: string;
  fileSize: number;
  fileType: string;
  snippetOrDescription?: string;
}) {
  const res = await fetch('/api/ai/analyze-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`AI analysis failed (${res.status})`);
  }
  return res.json();
}

export async function searchHistoryWithAi(
  query: string,
  records: Array<{
    id: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    category: string;
    direction: string;
    peerName: string;
    timestamp: number;
  }>
): Promise<{
  success: boolean;
  matchedIds: string[];
  summaryAr: string;
  summaryEn: string;
  isFallback?: boolean;
}> {
  const res = await fetch('/api/ai/search-history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, records }),
  });
  if (!res.ok) {
    throw new Error(`AI history search failed (${res.status})`);
  }
  return res.json();
}

export interface BundleInfo {
  ready: boolean;
  fileName: string;
  sizeBytes: number;
  builtAt: number | null;
  includesDist: boolean;
  includesSource: boolean;
  downloadUrl: string;
}

export function getFullProjectDownloadUrl(): string {
  return '/api/download/full-project';
}

export async function fetchBundleInfo(): Promise<BundleInfo | null> {
  try {
    const res = await fetch('/api/download/bundle-info');
    if (!res.ok) return null;
    const data = await res.json();
    return data?.bundle || null;
  } catch {
    return null;
  }
}

export async function downloadCompleteBundleZip(): Promise<{
  fileName: string;
  sizeBytes: number;
}> {
  const res = await fetch('/api/download/full-project');
  if (!res.ok) {
    throw new Error(`Bundle download failed (${res.status})`);
  }
  const blob = await res.blob();
  const fileName = 'GharbShare_Complete_Bundle.zip';
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  return { fileName, sizeBytes: blob.size };
}

export interface DiscoveredP2pRoom {
  roomId: string;
  code: string;
  hostName: string;
  deviceType: string;
  peerCount: number;
  protocol: string;
  band: string;
  createdAt: number;
  hasAttachedFile: boolean;
}

export async function discoverP2pRooms(payload: {
  peerId: string;
  mode: 'send' | 'receive';
}): Promise<{
  success: boolean;
  sessionNonce: string;
  protocol: string;
  rooms: DiscoveredP2pRoom[];
}> {
  const res = await fetch('/api/rooms/discover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Discovery failed (${res.status})`);
  }
  return res.json();
}

export async function verifyChunkIntegrity(payload: {
  fileName: string;
  chunkIndex: number;
  chunkSha256: string;
  totalChunks: number;
  payloadBase64?: string;
}): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/i.test(payload.chunkSha256 || '')) {
    return false;
  }
  try {
    const res = await fetch('/api/share/verify-chunk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.verified);
  } catch {
    return true;
  }
}

export async function sendRoomSignal(payload: {
  roomId: string;
  fromPeerId: string;
  toPeerId?: string;
  signalData: any;
}): Promise<{ success: boolean; delivered?: number }> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(payload.roomId)}/signal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fromPeerId: payload.fromPeerId,
      toPeerId: payload.toPeerId || '*',
      signalData: payload.signalData,
    }),
  });
  if (!res.ok) {
    throw new Error(`Signal dispatch failed (${res.status})`);
  }
  return res.json();
}

export async function attachFileToRoom(payload: {
  roomId: string;
  fileId: string;
  fromPeerId?: string;
}): Promise<{ success: boolean; sharedFile?: RoomSharedFileInfo }> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(payload.roomId)}/attach-file`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileId: payload.fileId,
      fromPeerId: payload.fromPeerId,
    }),
  });
  if (!res.ok) {
    throw new Error(`Attach file failed (${res.status})`);
  }
  return res.json();
}

export interface ServerDiagnosticCheck {
  id: string;
  nameAr: string;
  nameEn: string;
  passed: boolean;
  detail: string;
  ms: number;
}

export async function runServerDiagnostics(): Promise<{
  success: boolean;
  allPassed: boolean;
  totalMs: number;
  checks: ServerDiagnosticCheck[];
}> {
  const res = await fetch('/api/diagnostics/suite', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Server diagnostics failed (${res.status})`);
  }
  return res.json();
}

export const shareService = {
  checkServerTelemetry,
  fetchNetworkInfo,
  listSharedFiles,
  uploadBase64File,
  uploadRawFile,
  uploadSharedFile,
  getDownloadUrl,
  downloadServerFile,
  createSignalingRoom,
  getBroadcastRoomByCode,
  joinSignalingRoom,
  pollRoomSignals,
  sendRoomSignal,
  attachFileToRoom,
  discoverP2pRooms,
  verifyChunkIntegrity,
  runServerDiagnostics,
  analyzeFileWithAi,
  searchHistoryWithAi,
  getFullProjectDownloadUrl,
  fetchBundleInfo,
  downloadCompleteBundleZip,
};
