import { SharedFile, TransferFile, TransferRecord, FileCategory } from '../types';
import { formatBytes } from './format';
import {
  blobToDataUrl,
  uploadSharedFile,
  getDownloadUrl,
  downloadServerFile,
} from '../services/shareService';
import { buildRealZipBlob } from './localMediaSynthesizer';

export function sharedFileToTransferFile(file: SharedFile): TransferFile {
  const categoryMap: Record<string, FileCategory> = {
    video: 'videos',
    audio: 'music',
  };
  return {
    id: file.id,
    name: file.name,
    size: file.size,
    type: file.extension,
    category: categoryMap[file.category] || file.category,
    url: file.url,
    previewUrl: file.thumbnailUrl || (file.category === 'photos' ? file.url : undefined),
    date: file.date,
    duration: file.duration,
  };
}

export function transferFileToSharedFile(file: TransferFile): SharedFile {
  const ext = (file.name.split('.').pop() || file.type || 'FILE').toUpperCase();
  let cat: FileCategory = file.category;
  if (cat === 'videos') cat = 'video';
  if (cat === 'music') cat = 'audio';

  let iconType = 'doc';
  if (cat === 'video') iconType = 'video';
  else if (cat === 'audio') iconType = 'audio';
  else if (cat === 'photos') iconType = 'image';
  else if (cat === 'apps') iconType = 'apk';
  else if (cat === 'archives') iconType = 'archive';

  return {
    id: file.id,
    name: file.name,
    size: file.size,
    sizeFormatted: formatBytes(file.size),
    category: cat,
    extension: ext,
    date: file.date || 'الآن',
    url: file.url || file.previewUrl,
    thumbnailUrl: file.previewUrl || (cat === 'photos' ? file.url : undefined),
    duration: file.duration,
    iconType,
    downloadCount: 0,
  };
}

export function createTransferHistoryRecord(
  file: SharedFile,
  peerName: string,
  direction: 'sent' | 'received' = 'sent',
  speedMbps = 48.2
): TransferRecord {
  return {
    id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    fileName: file.name,
    fileSize: file.size,
    fileType: file.extension,
    category:
      file.category === 'video'
        ? 'videos'
        : file.category === 'audio'
        ? 'music'
        : file.category,
    direction,
    peerName,
    peerDevice: 'android',
    timestamp: Date.now(),
    status: 'completed',
    progress: 100,
    speedMbps,
    downloadUrl: file.serverFileId ? getDownloadUrl(file.serverFileId) : file.url,
    blobUrl: file.url,
  };
}

export function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return blobToDataUrl(blob);
}

export async function uploadSharedFileToServer(
  file: SharedFile,
  senderName = 'Gharb Share Web',
  onProgress?: (percent: number) => void
): Promise<{ fileId: string; downloadUrl: string } | null> {
  return uploadSharedFile(file, senderName, onProgress);
}

export async function triggerFileDownload(file: SharedFile) {
  if (file.serverFileId) {
    downloadServerFile(file.serverFileId, file.name);
    return;
  }

  if (file.url && file.url !== '#') {
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  if (file.extension.toUpperCase() === 'ZIP') {
    try {
      const zipBlob = await buildRealZipBlob(file);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name.endsWith('.zip') ? file.name : `${file.name}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return;
    } catch {
      // Fall through to text package fallback
    }
  }

  const content =
    file.content ||
    `Gharb Share Package: ${file.name}\nFormat: ${file.extension}\nSize: ${file.sizeFormatted}\nGenerated: ${new Date().toISOString()}\n`;
  const blob = new Blob([content], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function formatVideoDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function extractVideoThumbnailAndDuration(
  source: File | string
): Promise<{ thumbnailUrl?: string; duration?: string }> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || (typeof source === 'string' && !source.trim())) {
      resolve({});
      return;
    }

    const video = document.createElement('video');
    const isFile = typeof source !== 'string';
    const objectUrl = isFile ? URL.createObjectURL(source) : source;
    let settled = false;
    let capturedDuration: string | undefined;

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        video.pause();
      } catch {}
      video.removeAttribute('src');
      if (isFile) {
        URL.revokeObjectURL(objectUrl);
      }
    };

    const finish = (result: { thumbnailUrl?: string; duration?: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
      resolve(result);
    };

    const captureFrame = () => {
      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        if (vw <= 0 || vh <= 0) {
          finish({ duration: capturedDuration });
          return;
        }
        const targetWidth = Math.min(640, vw);
        const targetHeight = Math.max(1, Math.round((vh / vw) * targetWidth));
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish({ duration: capturedDuration });
          return;
        }
        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        finish({ thumbnailUrl: dataUrl, duration: capturedDuration });
      } catch {
        finish({ duration: capturedDuration });
      }
    };

    const timeoutId = setTimeout(() => {
      finish({ duration: capturedDuration });
    }, 6500);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (!isFile && !objectUrl.startsWith('blob:') && !objectUrl.startsWith('/')) {
      video.crossOrigin = 'anonymous';
    }

    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        capturedDuration = formatVideoDuration(video.duration);
      }
      const seekTime =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.min(1.5, Math.max(0.1, video.duration * 0.25))
          : 0.2;
      try {
        video.currentTime = seekTime;
      } catch {
        captureFrame();
      }
    };

    video.onseeked = () => {
      captureFrame();
    };

    video.onloadeddata = () => {
      setTimeout(() => {
        if (!settled && video.readyState >= 2) {
          captureFrame();
        }
      }, 450);
    };

    video.onerror = () => {
      finish({});
    };

    video.src = objectUrl;
  });
}
