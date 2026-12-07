import React, { useState, useMemo } from 'react';
import {
  Minimize2,
  Zap,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { SharedFile } from '../types';
import { formatBytes } from '../utils/format';
import { soundEffects } from '../utils/audio';
import {
  COMPRESSION_PRESETS,
  CompressionPresetId,
  CompressedMediaResult,
  compressImageSharedFile,
  compressVideoSharedFile,
  isCompressibleMedia,
} from '../utils/mediaCompression';

interface MediaCompressionBarProps {
  files: SharedFile[];
  lang: 'ar' | 'en';
  variant?: 'float' | 'modal';
  onCompressedComplete: (
    results: CompressedMediaResult[]
  ) => void;
}

export const MediaCompressionBar: React.FC<MediaCompressionBarProps> = ({
  files,
  lang,
  variant = 'float',
  onCompressedComplete,
}) => {
  const isAr = lang === 'ar';
  const [selectedPreset, setSelectedPreset] = useState<CompressionPresetId>('balanced');
  const [isCompressing, setIsCompressing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [lastSummary, setLastSummary] = useState<{
    originalBytes: number;
    compressedBytes: number;
    count: number;
  } | null>(null);

  const compressibleFiles = useMemo(
    () => files.filter(isCompressibleMedia),
    [files]
  );

  if (compressibleFiles.length === 0) return null;

  const totalMediaBytes = compressibleFiles.reduce((acc, f) => acc + f.size, 0);

  const handleCompressNow = async () => {
    if (isCompressing || compressibleFiles.length === 0) return;
    soundEffects.playClick();
    setIsCompressing(true);
    setProgressPct(5);
    setLastSummary(null);

    const results: CompressedMediaResult[] = [];
    const totalCount = compressibleFiles.length;

    try {
      for (let i = 0; i < totalCount; i++) {
        const target = compressibleFiles[i];
        const basePct = Math.round((i / totalCount) * 100);
        const spanPct = Math.round(100 / totalCount);

        if (target.category === 'photos') {
          const res = await compressImageSharedFile(target, selectedPreset, lang);
          results.push(res);
          setProgressPct(Math.min(99, basePct + spanPct));
        } else {
          const res = await compressVideoSharedFile(
            target,
            selectedPreset,
            lang,
            (itemPct) => {
              const combined = Math.min(99, basePct + Math.round((itemPct / 100) * spanPct));
              setProgressPct(combined);
            }
          );
          results.push(res);
        }
      }

      const originalBytes = results.reduce((sum, r) => sum + r.originalBytes, 0);
      const compressedBytes = results.reduce((sum, r) => sum + r.compressedBytes, 0);

      setProgressPct(100);
      setLastSummary({
        originalBytes,
        compressedBytes,
        count: results.length,
      });
      soundEffects.playComplete();
      onCompressedComplete(results);
    } finally {
      setIsCompressing(false);
    }
  };

  const savedBytes = lastSummary
    ? Math.max(0, lastSummary.originalBytes - lastSummary.compressedBytes)
    : 0;
  const savedPercent =
    lastSummary && lastSummary.originalBytes > 0
      ? Math.max(1, Math.round((savedBytes / lastSummary.originalBytes) * 100))
      : 0;
  // Estimate transfer seconds saved at ~15 MB/s mobile Wi-Fi
  const estimatedSecondsSaved = Math.max(1, Math.round(savedBytes / (15 * 1024 * 1024)));

  return (
    <div
      className={`w-full rounded-2xl border p-3 space-y-2.5 transition-all ${
        variant === 'modal'
          ? 'bg-slate-950/90 border-slate-800 text-slate-100'
          : 'bg-white/90 dark:bg-slate-900/90 border-cyan-200 dark:border-cyan-800/80 text-slate-900 dark:text-slate-100 shadow-sm'
      }`}
    >
      {/* Top Row: Title + Quick Compress Button */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Minimize2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
              <span>{isAr ? 'ضغط الصور والفيديو قبل الإرسال' : 'Quick Media Compression'}</span>
              <span className="text-[10px] font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                ({compressibleFiles.length} · {formatBytes(totalMediaBytes)})
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {isAr
                ? 'تقليل وقت النقل وتوفير المساحة وحفظ نسخة مضغوطة'
                : 'Shrink photos & videos before sending to save time & space'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isCompressing}
          onClick={handleCompressNow}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-60 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
        >
          {isCompressing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="font-mono tabular-nums">
                {isAr ? `جاري الضغط ${progressPct}%` : `Compressing ${progressPct}%`}
              </span>
            </>
          ) : (
            <>
              <Zap className="w-4 h-4 fill-current" />
              <span>{isAr ? 'ضغط الوسائط الآن' : 'Compress Now'}</span>
            </>
          )}
        </button>
      </div>

      {/* 3 Quick Preset Buttons */}
      <div className="grid grid-cols-3 gap-1.5">
        {(['compact', 'balanced', 'light'] as CompressionPresetId[]).map((presetId) => {
          const preset = COMPRESSION_PRESETS[presetId];
          const isActive = selectedPreset === presetId;
          return (
            <button
              key={presetId}
              type="button"
              disabled={isCompressing}
              onClick={() => {
                soundEffects.playClick();
                setSelectedPreset(presetId);
              }}
              className={`min-h-[44px] px-2.5 py-1.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                isActive
                  ? variant === 'modal'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-sm'
                    : 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm font-bold'
                  : variant === 'modal'
                  ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  : 'bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <span className="text-[11px] font-bold leading-tight whitespace-nowrap">
                {isAr ? preset.labelAr : preset.labelEn}
              </span>
              <span
                className={`text-[9px] leading-tight mt-0.5 truncate max-w-full ${
                  isActive
                    ? variant === 'modal'
                      ? 'text-amber-200/80'
                      : 'text-slate-900/80'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isAr ? preset.descAr : preset.descEn}
              </span>
            </button>
          );
        })}
      </div>

      {/* Progress Bar while compressing */}
      {isCompressing && (
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Before vs After Size Comparison Strip */}
      {lastSummary && !isCompressing && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              {isAr ? `تم ضغط ${lastSummary.count} ملف وحفظه:` : `Compressed ${lastSummary.count} file(s):`}
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 line-through">
              {formatBytes(lastSummary.originalBytes)}
            </span>
            {isAr ? (
              <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <ArrowRight className="w-3.5 h-3.5 text-emerald-500" />
            )}
            <span className="font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-300">
              {formatBytes(lastSummary.compressedBytes)}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 font-mono tabular-nums">
              -{savedPercent}% {isAr ? 'توفير' : 'Saved'}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {isAr ? `~${estimatedSecondsSaved}ث أسرع` : `~${estimatedSecondsSaved}s faster`}
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
