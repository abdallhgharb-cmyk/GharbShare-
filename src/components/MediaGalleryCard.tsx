import React, { useState } from 'react';
import {
  Play,
  Image as ImageIcon,
  Film,
  Check,
  Share2,
  Eye,
  Loader2,
} from 'lucide-react';
import { SharedFile } from '../types';
import { ShareDropdownMenu } from './ShareDropdownMenu';

interface MediaGalleryCardProps {
  file: SharedFile;
  isSelected: boolean;
  isExtracting?: boolean;
  lang: 'ar' | 'en';
  isShareDropdownOpen: boolean;
  onToggleSelect: (id: string) => void;
  onOpenFile: (file: SharedFile) => void;
  onToggleShareDropdown: (id: string | null) => void;
  onSelectShareMethod: (method: 'wifi' | 'bluetooth' | 'qr', files: SharedFile[]) => void;
}

export const MediaGalleryCard: React.FC<MediaGalleryCardProps> = ({
  file,
  isSelected,
  isExtracting = false,
  lang,
  isShareDropdownOpen,
  onToggleSelect,
  onOpenFile,
  onToggleShareDropdown,
  onSelectShareMethod,
}) => {
  const isAr = lang === 'ar';
  const [imgError, setImgError] = useState(false);

  const isVideo = file.category === 'video' || file.category === 'videos';
  const previewSrc = file.thumbnailUrl || (file.category === 'photos' ? file.url : undefined);
  const showImage = Boolean(previewSrc && !imgError);

  return (
    <div
      onClick={() => onToggleSelect(file.id)}
      className={`relative rounded-2xl border transition-all cursor-pointer flex flex-col justify-between text-right group ${
        isSelected
          ? 'bg-cyan-50 dark:bg-cyan-950/30 border-cyan-500 ring-2 ring-cyan-500/30 shadow-lg shadow-cyan-500/10'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm'
      }`}
    >
      {/* Visual Gallery Thumbnail Header */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-t-[15px] bg-slate-900">
        {showImage ? (
          <img
            src={previewSrc}
            alt={file.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex flex-col items-center justify-center gap-1.5 text-slate-400">
            {isExtracting ? (
              <>
                <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
                <span className="text-[10px] font-medium text-slate-300">
                  {isAr ? 'جاري التقاط المعاينة...' : 'Capturing frame...'}
                </span>
              </>
            ) : isVideo ? (
              <>
                <Film className="w-7 h-7 text-cyan-400/80" />
                <span className="text-[10px] font-mono text-slate-400">{file.extension}</span>
              </>
            ) : (
              <>
                <ImageIcon className="w-7 h-7 text-emerald-400/80" />
                <span className="text-[10px] font-mono text-slate-400">{file.extension}</span>
              </>
            )}
          </div>
        )}

        {/* Measured Contrast Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35 pointer-events-none" />

        {/* Top-Right Selection Circle (44x44px hit target) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(file.id);
          }}
          aria-label={isSelected ? (isAr ? 'إلغاء التحديد' : 'Deselect') : (isAr ? 'تحديد الملف' : 'Select file')}
          className="absolute top-0.5 right-0.5 min-w-[44px] min-h-[44px] flex items-center justify-center z-10 cursor-pointer"
        >
          <span
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
              isSelected
                ? 'bg-cyan-500 border-white text-slate-950 shadow-md scale-105'
                : 'bg-black/45 border-white/85 text-transparent group-hover:border-cyan-300'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </button>

        {/* Top-Left Media Kind Tag */}
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[10px] font-bold text-white/95 pointer-events-none">
          {isVideo ? (isAr ? 'فيديو' : 'Video') : (isAr ? 'صورة' : 'Photo')}
        </span>

        {/* Center Quick Play / Preview Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenFile(file);
          }}
          title={isVideo ? (isAr ? 'تشغيل الفيديو' : 'Play Video') : (isAr ? 'عرض الصورة' : 'View Photo')}
          className={`absolute inset-0 m-auto w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            isVideo
              ? 'bg-black/55 hover:bg-cyan-500 text-white hover:text-slate-950 backdrop-blur-xs border border-white/40 shadow-lg'
              : 'bg-black/45 hover:bg-emerald-500 text-white hover:text-slate-950 backdrop-blur-xs border border-white/35 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 shadow-lg'
          }`}
        >
          {isVideo ? (
            <Play className="w-5 h-5 fill-current ms-0.5" />
          ) : (
            <Eye className="w-5 h-5" />
          )}
        </button>

        {/* Bottom Duration (Video) or Resolution/Format (Photo) Badge */}
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/75 backdrop-blur-xs text-white font-mono tabular-nums text-[11px] font-bold">
            {isVideo ? (
              <>
                <Play className="w-2.5 h-2.5 fill-current text-cyan-400" />
                <span>{file.duration || '00:00'}</span>
              </>
            ) : (
              <span>{file.resolution || file.extension}</span>
            )}
          </span>

          <span className="text-[10px] font-mono tabular-nums text-white/90 bg-black/60 backdrop-blur-xs px-1.5 py-0.5 rounded-md">
            {file.sizeFormatted}
          </span>
        </div>
      </div>

      {/* Card Body: File Name, Clean Unboxed Metadata & Action Buttons */}
      <div className="p-3 flex flex-col justify-between gap-2.5 flex-1">
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
            {file.name}
          </h4>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
            <span className="font-mono">{file.extension}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{file.date}</span>
          </div>
        </div>

        {/* Bottom Action Strip */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px] gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenFile(file);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950 hover:bg-cyan-100 dark:hover:bg-cyan-900 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60 font-semibold text-[10px] flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            {isVideo ? <Play className="w-3 h-3 fill-current" /> : <Eye className="w-3 h-3" />}
            <span>{isVideo ? (isAr ? 'تشغيل' : 'Play') : (isAr ? 'معاينة' : 'View')}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleShareDropdown(isShareDropdownOpen ? null : file.id);
              }}
              className={`px-2.5 py-1.5 rounded-lg border font-semibold text-[10px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isShareDropdownOpen
                  ? 'bg-cyan-500 text-slate-950 border-cyan-500 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              title={isAr ? 'مشاركة عبر البلوتوث، الواي فاي، أو رمز QR' : 'Share via Bluetooth, Wi-Fi, or QR Code'}
            >
              <Share2 className="w-3 h-3" />
              <span>{isAr ? 'مشاركة' : 'Share'}</span>
            </button>

            <ShareDropdownMenu
              isOpen={isShareDropdownOpen}
              onClose={() => onToggleShareDropdown(null)}
              onSelectMethod={(method) => onSelectShareMethod(method, [file])}
              targetFileName={file.name}
              lang={lang}
              align="left"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
