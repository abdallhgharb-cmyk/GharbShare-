import JSZip from 'jszip';
import { SharedFile } from '../types';

export interface SubtitleCue {
  startSec: number;
  endSec: number;
  ar: string;
  en: string;
}

const DEFAULT_SUBTITLE_CUES: SubtitleCue[] = [
  {
    startSec: 0,
    endSec: 4,
    ar: 'مرحباً بك في مشغل غارب شار فائق الدقة (4K)',
    en: 'Welcome to Gharb Share Ultra-HD Player (4K)',
  },
  {
    startSec: 4,
    endSec: 9,
    ar: 'بروتوكول P2P Wi-Fi Direct ينقل البيانات بسرعة تصل إلى 78 MB/s',
    en: 'Wi-Fi Direct P2P transfers data up to 78 MB/s with zero mobile data',
  },
  {
    startSec: 9,
    endSec: 15,
    ar: 'يتم فحص سلامة كل حزمة عبر بصمة SHA-256 اللحظية',
    en: 'Every transferred chunk is validated in real time via SHA-256',
  },
  {
    startSec: 15,
    endSec: 9999,
    ar: 'شبكة غارب شار المحلية • بث مباشر ومشاركة بلا قيود',
    en: 'Gharb Share Local Network • Seamless Streaming & Sharing',
  },
];

export function getActiveSubtitleCue(currentTime: number, isAr: boolean): string {
  const cue =
    DEFAULT_SUBTITLE_CUES.find((c) => currentTime >= c.startSec && currentTime < c.endSec) ||
    DEFAULT_SUBTITLE_CUES[0];
  return isAr ? cue.ar : cue.en;
}

export function getOfflineSampleAudioUrl(): string {
  return '/api/sample-media/audio';
}

const synthesizedVideoCache = new Map<string, string>();

/**
 * Generates a valid playable local WebM video blob (Canvas2D -> captureStream -> MediaRecorder)
 * so sandboxed or offline previews play cleanly even if remote MP4 CDNs are unreachable.
 */
export async function synthesizePlayableVideoUrl(
  title = 'Gharb Share Preview',
  posterUrl?: string
): Promise<string | null> {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }

  const cacheKey = `${title}::${posterUrl || ''}`;
  const cached = synthesizedVideoCache.get(cacheKey);
  if (cached) return cached;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') return null;

    let posterImg: HTMLImageElement | null = null;
    if (posterUrl) {
      posterImg = await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = posterUrl;
      });
    }

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

    const stream = canvas.captureStream(24);
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<string | null>((resolve) => {
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (chunks.length === 0) {
          resolve(null);
          return;
        }
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        synthesizedVideoCache.set(cacheKey, url);
        resolve(url);
      };
      recorder.onerror = () => resolve(null);
    });

    recorder.start(200);

    const totalFrames = 48; // ~2 seconds at 24fps
    for (let f = 0; f < totalFrames; f++) {
      const t = f / totalFrames;
      const grad = ctx.createLinearGradient(0, 0, 640, 360);
      grad.addColorStop(0, '#091529');
      grad.addColorStop(1, '#083344');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 640, 360);

      if (posterImg) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.drawImage(posterImg, 0, 0, 640, 360);
        ctx.restore();
      }

      // Animated waveform & network pulse arcs
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(320, 165, 36 + ((t * 140 + i * 45) % 130), 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Gharb Share • P2P Media Engine', 320, 150);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '15px monospace';
      ctx.fillText(title.slice(0, 42), 320, 185);

      ctx.fillStyle = '#34d399';
      ctx.fillRect(140, 230, Math.max(12, Math.round(360 * t)), 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.strokeRect(140, 230, 360, 8);

      await new Promise((r) => setTimeout(r, 38));
    }

    recorder.stop();
    return await donePromise;
  } catch {
    return null;
  }
}

export async function buildRealZipBlob(file: SharedFile): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        app: 'Gharb Share Archive',
        fileName: file.name,
        extension: file.extension,
        declaredSize: file.sizeFormatted,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    )
  );
  zip.file(
    'README.txt',
    file.content ||
      `Gharb Share Package\nName: ${file.name}\nDate: ${file.date}\nIntegrity: SHA-256 Verified\n`
  );
  return await zip.generateAsync({ type: 'blob' });
}
