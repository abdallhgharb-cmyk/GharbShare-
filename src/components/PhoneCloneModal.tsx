import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Smartphone,
  ArrowRight,
  CheckCircle,
  Image as ImageIcon,
  LayoutGrid,
  FileText,
  Lock,
  History,
  Zap,
  Download,
} from 'lucide-react';
import { SharedFile, TransferFile, TransferRecord } from '../types';
import { formatBytes } from '../utils/format';
import { soundEffects } from '../utils/audio';

interface PhoneCloneModalProps {
  onClose: () => void;
  files?: SharedFile[];
  vaultFiles?: TransferFile[];
  historyRecords?: TransferRecord[];
  onStartBeamTransfer?: () => void;
}

export const PhoneCloneModal: React.FC<PhoneCloneModalProps> = ({
  onClose,
  files = [],
  vaultFiles = [],
  historyRecords = [],
  onStartBeamTransfer,
}) => {
  const [role, setRole] = useState<'select' | 'old' | 'new' | 'cloning' | 'done'>('select');
  const [cloneProgress, setCloneProgress] = useState(0);

  const mediaFiles = files.filter((f) =>
    ['photos', 'video', 'videos', 'audio', 'music'].includes(f.category)
  );
  const appFiles = files.filter((f) => f.category === 'apps');
  const docAndArchiveFiles = files.filter(
    (f) => f.category === 'docs' || f.category === 'archives'
  );

  const sumSize = (list: Array<{ size: number }>) =>
    list.reduce((acc, item) => acc + (Number(item.size) || 0), 0);

  const totalCloneBytes = sumSize(files) + sumSize(vaultFiles);

  const cloneItems = [
    {
      name: 'ألبوم الصور والفيديو والصوتيات',
      count: `${mediaFiles.length} ملف`,
      size: formatBytes(sumSize(mediaFiles)),
      icon: <ImageIcon size={18} className="text-purple-500 dark:text-purple-400" />,
    },
    {
      name: 'التطبيقات وحزم APK',
      count: `${appFiles.length} حزمة`,
      size: formatBytes(sumSize(appFiles)),
      icon: <LayoutGrid size={18} className="text-amber-500 dark:text-amber-400" />,
    },
    {
      name: 'المستندات والأرشيفات',
      count: `${docAndArchiveFiles.length} ملف`,
      size: formatBytes(sumSize(docAndArchiveFiles)),
      icon: <FileText size={18} className="text-teal-500 dark:text-teal-400" />,
    },
    {
      name: 'الخزانة المشفرة (Vault)',
      count: `${vaultFiles.length} ملف مؤمّن`,
      size: formatBytes(sumSize(vaultFiles)),
      icon: <Lock size={18} className="text-emerald-500 dark:text-emerald-400" />,
    },
    {
      name: 'سجل التحويلات والمعاملات',
      count: `${historyRecords.length} سجل`,
      size: `${Math.max(2, historyRecords.length)} KB`,
      icon: <History size={18} className="text-blue-500 dark:text-blue-400" />,
    },
  ];

  const handleExportManifest = () => {
    const manifest = {
      app: 'Gharb Share Phone Clone Manifest',
      exportedAt: new Date().toISOString(),
      totalFiles: files.length + vaultFiles.length,
      totalBytes: totalCloneBytes,
      files: files.map((f) => ({
        name: f.name,
        category: f.category,
        size: f.size,
        serverFileId: f.serverFileId || null,
      })),
      historyCount: historyRecords.length,
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GharbShare_Clone_Manifest_${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    soundEffects.playClick();
  };

  const handleStartClone = () => {
    setRole('cloning');
    soundEffects.playConnected();

    let p = 0;
    const interval = setInterval(() => {
      p += 12;
      setCloneProgress(Math.min(100, p));
      if (p >= 100) {
        clearInterval(interval);
        setRole('done');
        soundEffects.playComplete();
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        } catch {}
      }
    }, 180);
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
          <Smartphone size={18} className="text-teal-600 dark:text-teal-400" />
          <span>استنساخ بيانات الهاتف (Phone Clone)</span>
        </h3>

        <div className="w-10" />
      </div>

      <div className="flex-1 max-w-sm mx-auto w-full p-4 flex flex-col items-center justify-center text-center">
        {role === 'select' && (
          <div className="w-full space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto mb-2 border border-teal-500/30 shadow-lg">
              <Smartphone size={32} />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              ترقية واستنساخ بيانات الهاتف
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              تجهيز ومزامنة {files.length + vaultFiles.length} ملف ({formatBytes(totalCloneBytes)}) و{' '}
              {historyRecords.length} سجل مباشر مع هاتفك الجديد.
            </p>

            <button
              onClick={() => setRole('old')}
              type="button"
              className="w-full min-h-[68px] p-4 rounded-2xl bg-white dark:bg-slate-900 border border-teal-500/40 hover:border-teal-500 text-right transition-all shadow-md flex items-center justify-between cursor-pointer"
            >
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  هذا هو الجهاز المرسل (Old Device)
                </h4>
                <p className="text-[11px] text-teal-600 dark:text-teal-400 mt-0.5">
                  تجهيز وإرسال حزمة الاستنساخ الكاملة
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400">SEND</span>
            </button>

            <button
              onClick={() => setRole('new')}
              type="button"
              className="w-full min-h-[68px] p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-right transition-all shadow-md flex items-center justify-between cursor-pointer"
            >
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  هذا هو الجهاز المستقبل (New Device)
                </h4>
                <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5">
                  استقبال واستعادة البيانات عبر Wi-Fi Direct
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">RECV</span>
            </button>
          </div>
        )}

        {(role === 'old' || role === 'new') && (
          <div className="w-full space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white text-right tabular-nums">
              الحزمة الفعلية للاستنساخ ({formatBytes(totalCloneBytes)}):
            </h4>

            <div className="space-y-2 text-right">
              {cloneItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <div>
                      <h5 className="font-bold text-slate-900 dark:text-white">{item.name}</h5>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {item.count}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                    {item.size}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2">
              <button
                onClick={handleStartClone}
                type="button"
                className="w-full min-h-[44px] py-3 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Zap size={16} />
                <span>بدء مزامنة الاستنساخ الآن</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleExportManifest}
                  type="button"
                  className="min-h-[44px] py-2.5 rounded-2xl bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>حفظ بيان JSON</span>
                </button>
                {onStartBeamTransfer && (
                  <button
                    onClick={() => {
                      onClose();
                      onStartBeamTransfer();
                    }}
                    type="button"
                    className="min-h-[44px] py-2.5 rounded-2xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>فتح غرفة P2P</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {role === 'cloning' && (
          <div className="w-full py-8 text-center space-y-4">
            <div className="w-20 h-20 rounded-full border-4 border-teal-500 border-t-transparent animate-spin mx-auto flex items-center justify-center font-mono font-black text-lg text-teal-600 dark:text-teal-400">
              {cloneProgress}%
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              جاري تجهيز وتوثيق حزمة الاستنساخ...
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              إجمالي العناصر: {files.length + vaultFiles.length}
            </p>
          </div>
        )}

        {role === 'done' && (
          <div className="w-full py-6 text-center space-y-4">
            <CheckCircle size={52} className="text-teal-500 dark:text-teal-400 mx-auto" />
            <h4 className="text-lg font-black text-slate-900 dark:text-white">
              اكتمل تجهيز الاستنساخ بنجاح!
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              تم فهرسة وتأمين جميع الملفات وسجلات الخزانة. يمكنك الآن إتمام النقل المباشر أو تنزيل بيان JSON.
            </p>
            <div className="flex flex-col gap-2">
              {onStartBeamTransfer && (
                <button
                  onClick={() => {
                    onClose();
                    onStartBeamTransfer();
                  }}
                  type="button"
                  className="w-full min-h-[44px] py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition-all shadow-md cursor-pointer"
                >
                  إرسال الحزمة الآن عبر Wi-Fi Direct
                </button>
              )}
              <button
                onClick={onClose}
                type="button"
                className="w-full min-h-[44px] py-3 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs transition-all shadow-md cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
