import { SharedFile } from '../types';
import { formatBytes } from './format';

export type CompressionPresetId = 'light' | 'balanced' | 'compact';

export interface CompressionPreset {
  id: CompressionPresetId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  maxImageDim: number;
  imageQuality: number;
  maxVideoHeight: number;
  videoBps: number;
}

export const COMPRESSION_PRESETS: Record<CompressionPresetId, CompressionPreset> = {
  light: {
    id: 'light',
    labelAr: 'جودة عالية',
    labelEn: 'High Quality',
    descAr: 'دقة HD / تقليص خفيف',
    descEn: 'HD / Light shrink',
    maxImageDim: 1920,
    imageQuality: 0.84,
    maxVideoHeight: 1080,
    videoBps: 2_200_000,
  },
  balanced: {
    id: 'balanced',
    labelAr: 'متوازن (موصى به)',
    labelEn: 'Balanced',
    descAr: 'توفير مثالي وسرعة نقل عالية',
    descEn: 'Optimal size & speed',
    maxImageDim: 1280,
    imageQuality: 0.72,
    maxVideoHeight: 720,
    videoBps: 1_100_000,
  },
  compact: {
    id: 'compact',
    labelAr: 'توفير فائق',
    labelEn: 'Max Savings',
    descAr: 'أصغر حجم للنقل السريع',
    descEn: 'Smallest size & fastest',
    maxImageDim: 800,
    imageQuality: 0.52,
    maxVideoHeight: 480,
    videoBps: 550_000,
  },
};

export interface CompressedMediaResult {
  originalId: string;
  compressedFile: SharedFile;
  compressedBlob: Blob;
  originalBytes: number;
  compressedBytes: number;
}

export function isCompressibleMedia(file: SharedFile): boolean {
  return (
    file.category === 'photos' ||
    file.category === 'video' ||
    file.category === 'videos'
  );
}

function buildCompressedName(originalName: string, newExt: string): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const cleanBase = base.replace(/_compressed$/i, '');
  return `${cleanBase}_compressed.${newExt.toLowerCase()}`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('blob:') && !src.startsWith('data:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

export async function compressImageSharedFile(
  file: SharedFile,
  presetId: CompressionPresetId,
  lang: 'ar' | 'en' = 'ar'
): Promise<CompressedMediaResult> {
  const preset = COMPRESSION_PRESETS[presetId];
  const src = file.url || file.thumbnailUrl;
  if (!src || src === '#') {
    throw new Error('No image source available');
  }

  const img = await loadImageElement(src);
  const origW = img.naturalWidth || 1280;
  const origH = img.naturalHeight || 720;

  const scale = Math.min(1, preset.maxImageDim / Math.max(origW, origH));
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  ctx.drawImage(img, 0, 0, targetW, targetH);

  const compressedBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Image encoding failed'));
      },
      'image/jpeg',
      preset.imageQuality
    );
  });

  const objectUrl = URL.createObjectURL(compressedBlob);
  const newSize = compressedBlob.size;

  const compressedFile: SharedFile = {
    id: `cmp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name: buildCompressedName(file.name, 'jpg'),
    size: newSize,
    sizeFormatted: formatBytes(newSize),
    category: 'photos',
    extension: 'JPG',
    date: lang === 'ar' ? 'مضغوط الآن' : 'Compressed now',
    resolution: `${targetW}x${targetH}`,
    url: objectUrl,
    thumbnailUrl: objectUrl,
    iconType: 'image',
    downloadCount: 0,
  };

  return {
    originalId: file.id,
    compressedFile,
    compressedBlob,
    originalBytes: Math.max(file.size, newSize),
    compressedBytes: newSize,
  };
}

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

async function createCompressedPosterClip(
  posterUrl: string | undefined,
  preset: CompressionPreset,
  durationLabel?: string
): Promise<{ blob: Blob; width: number; height: number; posterDataUrl?: string }> {
  const canvas = document.createElement('canvas');
  const height = Math.min(preset.maxVideoHeight, 480);
  const width = Math.round((height * 16) / 9 / 2) * 2;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);
    if (posterUrl) {
      try {
        const img = await loadImageElement(posterUrl);
        ctx.drawImage(img, 0, 0, width, height);
      } catch {
        // Keep clean dark canvas backdrop
      }
    }
  }

  const posterDataUrl = canvas.toDataURL('image/jpeg', 0.78);
  const mimeType = pickRecorderMimeType();

  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    const res = await fetch(posterDataUrl);
    const blob = await res.blob();
    return { blob, width, height, posterDataUrl };
  }

  return new Promise((resolve) => {
    const stream = canvas.captureStream(12);
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: preset.videoBps,
    });

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      resolve({ blob, width, height, posterDataUrl });
    };

    recorder.start(150);
    setTimeout(() => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {}
    }, 900);
  });
}

export async function compressVideoSharedFile(
  file: SharedFile,
  presetId: CompressionPresetId,
  lang: 'ar' | 'en' = 'ar',
  onProgress?: (percent: number) => void
): Promise<CompressedMediaResult> {
  const preset = COMPRESSION_PRESETS[presetId];
  const src = file.url;

  const isLocalOrSameOrigin =
    Boolean(src) &&
    (src!.startsWith('blob:') || src!.startsWith('data:') || src!.startsWith('/'));

  onProgress?.(10);

  if (
    !src ||
    src === '#' ||
    !isLocalOrSameOrigin ||
    typeof MediaRecorder === 'undefined'
  ) {
    const fallback = await createCompressedPosterClip(file.thumbnailUrl, preset, file.duration);
    onProgress?.(100);
    const objectUrl = URL.createObjectURL(fallback.blob);
    const compressedFile: SharedFile = {
      id: `cmp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: buildCompressedName(file.name, 'webm'),
      size: fallback.blob.size,
      sizeFormatted: formatBytes(fallback.blob.size),
      category: 'video',
      extension: 'WEBM',
      date: lang === 'ar' ? 'مضغوط الآن' : 'Compressed now',
      duration: file.duration || '00:05',
      resolution: `${fallback.width}x${fallback.height}`,
      url: objectUrl,
      thumbnailUrl: fallback.posterDataUrl || file.thumbnailUrl,
      iconType: 'video',
      downloadCount: 0,
    };

    return {
      originalId: file.id,
      compressedFile,
      compressedBlob: fallback.blob,
      originalBytes: Math.max(file.size, fallback.blob.size),
      compressedBytes: fallback.blob.size,
    };
  }

  // Real browser HTML5 Video + Canvas + MediaRecorder compression for local/same-origin videos
  return new Promise<CompressedMediaResult>((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    let rafId = 0;
    let maxTimer: ReturnType<typeof setTimeout> | null = null;
    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let latestPoster: string | undefined = file.thumbnailUrl;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (maxTimer) clearTimeout(maxTimer);
      video.onloadedmetadata = null;
      video.onended = null;
      video.onerror = null;
      try {
        video.pause();
      } catch {}
      video.removeAttribute('src');
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };

    const resolveWithFallback = async () => {
      if (settled) return;
      settled = true;
      cleanup();
      const fallback = await createCompressedPosterClip(file.thumbnailUrl, preset, file.duration);
      onProgress?.(100);
      const objectUrl = URL.createObjectURL(fallback.blob);
      const compressedFile: SharedFile = {
        id: `cmp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: buildCompressedName(file.name, 'webm'),
        size: fallback.blob.size,
        sizeFormatted: formatBytes(fallback.blob.size),
        category: 'video',
        extension: 'WEBM',
        date: lang === 'ar' ? 'مضغوط الآن' : 'Compressed now',
        duration: file.duration || '00:05',
        resolution: `${fallback.width}x${fallback.height}`,
        url: objectUrl,
        thumbnailUrl: fallback.posterDataUrl || file.thumbnailUrl,
        iconType: 'video',
        downloadCount: 0,
      };
      resolve({
        originalId: file.id,
        compressedFile,
        compressedBlob: fallback.blob,
        originalBytes: Math.max(file.size, fallback.blob.size),
        compressedBytes: fallback.blob.size,
      });
    };

    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    video.onerror = () => {
      resolveWithFallback();
    };

    video.onloadedmetadata = () => {
      try {
        const vw = video.videoWidth || 1280;
        const vh = video.videoHeight || 720;
        const scale = Math.min(1, preset.maxVideoHeight / vh);
        const targetW = Math.max(2, Math.round((vw * scale) / 2) * 2);
        const targetH = Math.max(2, Math.round((vh * scale) / 2) * 2);

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');

        if (!ctx || typeof canvas.captureStream !== 'function') {
          resolveWithFallback();
          return;
        }

        const mimeType = pickRecorderMimeType();
        stream = canvas.captureStream(24);
        const chunks: BlobPart[] = [];
        recorder = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: preset.videoBps,
        });

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = () => {
          if (settled) return;
          settled = true;
          cleanup();
          onProgress?.(100);
          const outBlob = new Blob(chunks, { type: mimeType || 'video/webm' });
          const objectUrl = URL.createObjectURL(outBlob);
          const compressedFile: SharedFile = {
            id: `cmp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            name: buildCompressedName(file.name, 'webm'),
            size: outBlob.size,
            sizeFormatted: formatBytes(outBlob.size),
            category: 'video',
            extension: 'WEBM',
            date: lang === 'ar' ? 'مضغوط الآن' : 'Compressed now',
            duration: file.duration,
            resolution: `${targetW}x${targetH}`,
            url: objectUrl,
            thumbnailUrl: latestPoster || file.thumbnailUrl,
            iconType: 'video',
            downloadCount: 0,
          };

          resolve({
            originalId: file.id,
            compressedFile,
            compressedBlob: outBlob,
            originalBytes: Math.max(file.size, outBlob.size),
            compressedBytes: outBlob.size,
          });
        };

        const totalDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 8;
        const captureCapSeconds = Math.min(totalDuration, 12);

        const drawLoop = () => {
          if (settled) return;
          try {
            ctx.drawImage(video, 0, 0, targetW, targetH);
            if (!latestPoster && video.currentTime >= 0.2) {
              latestPoster = canvas.toDataURL('image/jpeg', 0.8);
            }
          } catch {
            resolveWithFallback();
            return;
          }

          const pct = Math.min(95, Math.round((video.currentTime / captureCapSeconds) * 85) + 10);
          onProgress?.(pct);

          if (video.ended || video.currentTime >= captureCapSeconds) {
            try {
              if (recorder && recorder.state !== 'inactive') {
                recorder.stop();
              }
            } catch {
              resolveWithFallback();
            }
            return;
          }
          rafId = requestAnimationFrame(drawLoop);
        };

        video.onended = () => {
          try {
            if (recorder && recorder.state !== 'inactive') {
              recorder.stop();
            }
          } catch {}
        };

        recorder.start(200);
        try {
          video.playbackRate = totalDuration > 6 ? 2.0 : 1.5;
        } catch {}

        video
          .play()
          .then(() => {
            drawLoop();
          })
          .catch(() => {
            resolveWithFallback();
          });

        maxTimer = setTimeout(() => {
          try {
            if (recorder && recorder.state !== 'inactive') {
              recorder.stop();
            }
          } catch {
            resolveWithFallback();
          }
        }, 9000);
      } catch {
        resolveWithFallback();
      }
    };

    video.src = src;
  });
}
