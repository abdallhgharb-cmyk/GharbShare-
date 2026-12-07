import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Trash2,
  ArrowRight,
  CheckCircle,
  Sparkles,
  HardDrive,
} from 'lucide-react';
import { formatBytes } from '../utils/format';
import { soundEffects } from '../utils/audio';

interface StorageCleanerModalProps {
  onClose: () => void;
}

export const StorageCleanerModal: React.FC<StorageCleanerModalProps> = ({ onClose }) => {
  const [cleaningState, setCleaningState] = useState<'ready' | 'cleaning' | 'done'>('ready');
  const [cleanProgress, setCleanProgress] = useState(0);
  const [quotaBytes, setQuotaBytes] = useState<number | null>(null);
  const [usageBytes, setUsageBytes] = useState<number | null>(null);
  const [localStorageBytes, setLocalStorageBytes] = useState<number>(0);

  const inspectStorage = async () => {
    let lsSize = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          lsSize += (key.length + (localStorage.getItem(key)?.length || 0)) * 2;
        }
      }
    } catch {}
    setLocalStorageBytes(lsSize);

    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        setQuotaBytes(typeof est.quota === 'number' ? est.quota : null);
        setUsageBytes(typeof est.usage === 'number' ? est.usage : null);
      }
    } catch {}
  };

  useEffect(() => {
    inspectStorage();
  }, []);

  const cacheEstimateBytes = Math.max(4096, (usageBytes || 0) + localStorageBytes);

  const handleStartClean = () => {
    setCleaningState('cleaning');
    soundEffects.playClick();

    // Clean only non-essential temporary cache keys while keeping permissions/history intact
    try {
      localStorage.removeItem('gharb_offline_chat_v1');
      if ('caches' in window) {
        caches.keys().then((keys) => {
          keys.forEach((k) => caches.delete(k).catch(() => {}));
        }).catch(() => {});
      }
    } catch {}

    let p = 0;
    const interval = setInterval(() => {
      p += 20;
      setCleanProgress(Math.min(100, p));
      if (p >= 100) {
        clearInterval(interval);
        inspectStorage();
        setCleaningState('done');
        soundEffects.playComplete();
        try {
          confetti({
            particleCount: 70,
            spread: 60,
            origin: { y: 0.6 },
          });
        } catch {}
      }
    }, 120);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white animate-in fade-in overflow-y-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-900 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          title="رجوع"
        >
          <ArrowRight size={22} />
        </button>

        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Trash2 size={18} className="text-blue-600 dark:text-blue-400" />
          <span>فاحص ومنظف الذاكرة</span>
        </h3>

        <div className="w-10" />
      </div>

      <div className="flex-1 max-w-sm mx-auto w-full p-4 flex flex-col items-center justify-center text-center">
        {/* Large Clean Gauge */}
        <div className="relative w-44 h-44 my-4 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90">
            <circle cx="88" cy="88" r="76" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="10" fill="transparent" />
            <circle
              cx="88"
              cy="88"
              r="76"
              stroke="#3b82f6"
              strokeWidth="10"
              strokeDasharray="477"
              strokeDashoffset={cleaningState === 'done' ? 0 : 477 - (477 * cleanProgress) / 100}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-300 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center px-3">
            {cleaningState === 'done' ? (
              <CheckCircle size={44} className="text-emerald-500 dark:text-emerald-400" />
            ) : (
              <>
                <span className="font-mono text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                  {cleaningState === 'cleaning' ? `${cleanProgress}%` : formatBytes(cacheEstimateBytes)}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold mt-1">
                  {cleaningState === 'cleaning' ? 'جاري التنظيف...' : 'مساحة الكاش الفعلي'}
                </span>
              </>
            )}
          </div>
        </div>

        <h3 className="text-lg font-black text-slate-900 dark:text-white mb-1">
          {cleaningState === 'done' ? 'تم تحسين الذاكرة المؤقتة!' : 'تحليل وتحرير مساحة التخزين'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
          {cleaningState === 'done'
            ? 'تم تنظيف ذاكرة التخزين المؤقتة للمتصفح والبيانات المهجورة مع الحفاظ على سجل الأذونات والملفات.'
            : 'قياس المساحة المتاحة فعلياً عبر Storage API وإزالة مخلفات الكاش لتسريع النقل.'}
        </p>

        {/* Live Storage Breakdown */}
        <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 mb-6 text-right space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
              {quotaBytes !== null ? formatBytes(Math.max(0, quotaBytes - (usageBytes || 0))) : 'متاح'}
            </span>
            <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <HardDrive size={13} />
              <span>السعة الفارغة المتاحة (Quota)</span>
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-cyan-600 dark:text-cyan-400 font-bold tabular-nums">
              {usageBytes !== null ? formatBytes(usageBytes) : '0 B'}
            </span>
            <span className="text-slate-700 dark:text-slate-300">استخدام IndexedDB و Origin Storage</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-purple-600 dark:text-purple-400 font-bold tabular-nums">
              {formatBytes(localStorageBytes)}
            </span>
            <span className="text-slate-700 dark:text-slate-300">تخزين الإعدادات المحلي (LocalStorage)</span>
          </div>
        </div>

        {cleaningState === 'done' ? (
          <button
            onClick={onClose}
            type="button"
            className="w-full min-h-[44px] py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-all shadow-lg cursor-pointer"
          >
            تم (العودة للرئيسية)
          </button>
        ) : (
          <button
            onClick={handleStartClean}
            disabled={cleaningState === 'cleaning'}
            type="button"
            className="w-full min-h-[44px] py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-black text-xs transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles size={16} />
            <span>{cleaningState === 'cleaning' ? 'جاري التحسين...' : 'تنظيف وتحسين الذاكرة الآن'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
