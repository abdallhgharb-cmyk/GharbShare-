import React, { useState, useEffect } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Download,
  Share2,
} from 'lucide-react';
import { SharedFile } from '../types';
import { triggerFileDownload } from '../utils/fileHelpers';

interface PhotoLightboxModalProps {
  imageUrl: string;
  photos: SharedFile[];
  onChangeImage: (url: string) => void;
  onSharePhoto?: (file: SharedFile) => void;
  onClose: () => void;
  lang: 'ar' | 'en';
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  imageUrl,
  photos,
  onChangeImage,
  onSharePhoto,
  onClose,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [zoom, setZoom] = useState(1);

  const photoItems = photos.filter((f) => f.category === 'photos' && f.url);
  const currentIndex = photoItems.findIndex((p) => p.url === imageUrl);
  const activeFile: SharedFile =
    (currentIndex >= 0 ? photoItems[currentIndex] : null) || {
      id: 'preview-photo',
      name: isAr ? 'معاينة الصورة' : 'Photo Preview',
      size: 0,
      sizeFormatted: 'Image',
      category: 'photos',
      extension: 'JPG',
      date: isAr ? 'الآن' : 'Now',
      url: imageUrl,
      iconType: 'image',
    };

  useEffect(() => {
    setZoom(1);
  }, [imageUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && photoItems.length > 1 && currentIndex >= 0) {
        const prevIdx = (currentIndex - 1 + photoItems.length) % photoItems.length;
        if (photoItems[prevIdx].url) onChangeImage(photoItems[prevIdx].url!);
      } else if (e.key === 'ArrowLeft' && photoItems.length > 1 && currentIndex >= 0) {
        const nextIdx = (currentIndex + 1) % photoItems.length;
        if (photoItems[nextIdx].url) onChangeImage(photoItems[nextIdx].url!);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, photoItems, currentIndex, onChangeImage]);

  const handleStep = (offset: number) => {
    if (photoItems.length <= 1 || currentIndex < 0) return;
    const idx = (currentIndex + offset + photoItems.length) % photoItems.length;
    if (photoItems[idx].url) onChangeImage(photoItems[idx].url!);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-md p-4 pb-24 animate-in fade-in duration-200 select-none"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl mx-auto flex items-center justify-between gap-3 py-2 text-white"
      >
        <div className="min-w-0">
          <h4 className="text-sm font-bold truncate">{activeFile.name}</h4>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            {activeFile.resolution || activeFile.extension} · {activeFile.sizeFormatted}
            {photoItems.length > 1 && currentIndex >= 0
              ? ` · ${currentIndex + 1}/${photoItems.length}`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title={isAr ? 'تصغير' : 'Zoom Out'}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono px-1.5 tabular-nums">{zoom}x</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title={isAr ? 'تكبير' : 'Zoom In'}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title={isAr ? 'إعادة ضبط' : 'Reset Zoom'}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => triggerFileDownload(activeFile)}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 cursor-pointer"
            title={isAr ? 'تنزيل' : 'Download'}
          >
            <Download className="w-4 h-4" />
          </button>
          {onSharePhoto && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSharePhoto(activeFile);
              }}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 cursor-pointer"
              title={isAr ? 'مشاركة' : 'Share'}
            >
              <Share2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-rose-500/40 text-white cursor-pointer"
            title={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Canvas + Prev/Next */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex-1 w-full max-w-5xl mx-auto flex items-center justify-center overflow-auto"
      >
        {photoItems.length > 1 && (
          <button
            type="button"
            onClick={() => handleStep(-1)}
            className="absolute right-2 z-10 min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl bg-black/60 hover:bg-black/80 text-white border border-white/15 cursor-pointer"
            title={isAr ? 'الصورة السابقة' : 'Previous'}
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}

        <img
          src={imageUrl}
          alt={activeFile.name}
          style={{ transform: `scale(${zoom})` }}
          className="max-w-full max-h-[72vh] object-contain rounded-xl transition-transform duration-200 shadow-2xl"
        />

        {photoItems.length > 1 && (
          <button
            type="button"
            onClick={() => handleStep(1)}
            className="absolute left-2 z-10 min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl bg-black/60 hover:bg-black/80 text-white border border-white/15 cursor-pointer"
            title={isAr ? 'الصورة التالية' : 'Next'}
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
      </div>
    </div>
  );
};
