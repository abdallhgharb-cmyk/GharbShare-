import React, { useEffect, useRef } from 'react';
import { Wifi, Bluetooth, QrCode, ChevronLeft, Zap, ArrowRight, Sparkles } from 'lucide-react';

interface ShareDropdownMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMethod: (method: 'wifi' | 'bluetooth' | 'qr') => void;
  targetFileName?: string;
  lang: 'ar' | 'en';
  align?: 'left' | 'right' | 'center';
  position?: 'top' | 'bottom';
}

export const ShareDropdownMenu: React.FC<ShareDropdownMenuProps> = ({
  isOpen,
  onClose,
  onSelectMethod,
  targetFileName,
  lang,
  align = 'right',
  position = 'top',
}) => {
  const isAr = lang === 'ar';
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const alignClass = 
    align === 'left' ? 'left-0' :
    align === 'center' ? 'left-1/2 -translate-x-1/2' :
    'right-0';

  const posClass = position === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';

  return (
    <div
      ref={menuRef}
      className={`absolute ${alignClass} ${posClass} w-72 sm:w-80 bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-100 text-right`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Dropdown Header */}
      <div className="px-3 py-2 border-b border-slate-800/80 mb-1 flex items-center justify-between">
        <span className="text-xs font-bold text-white flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>{isAr ? 'خيارات إرسال ومشاركة الملف' : 'File Sharing Options'}</span>
        </span>
        {targetFileName && (
          <span className="text-[10px] text-slate-400 truncate max-w-[120px] font-mono">
            {targetFileName}
          </span>
        )}
      </div>

      <div className="space-y-1">
        {/* Option 1: عبر الواي فاي (Wi-Fi) */}
        <button
          onClick={() => {
            onSelectMethod('wifi');
            onClose();
          }}
          className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-slate-800/90 transition-colors text-right group cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-950/80 border border-cyan-700/60 text-cyan-400 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-all">
              <Wifi className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">
                {isAr ? 'عبر الواي فاي (Wi-Fi Direct)' : 'Via Wi-Fi Direct'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {isAr ? 'نقل فائق السرعة عبر الشبكة المحلية (حتى 60 MB/s)' : 'High-speed local network beam (up to 60 MB/s)'}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800 shrink-0">
            {isAr ? 'أسرع' : 'Fastest'}
          </span>
        </button>

        {/* Option 2: عبر البلوتوث (Bluetooth) */}
        <button
          onClick={() => {
            onSelectMethod('bluetooth');
            onClose();
          }}
          className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-slate-800/90 transition-colors text-right group cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-950/80 border border-indigo-700/60 text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-indigo-500 group-hover:text-slate-950 transition-all">
              <Bluetooth className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white group-hover:text-indigo-300 transition-colors">
                {isAr ? 'عبر البلوتوث (Bluetooth)' : 'Via Bluetooth'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {isAr ? 'إرسال مباشر بدون راوتر أو إنترنت (نطاق 10 متر)' : 'Direct beam without router or internet'}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 shrink-0">
            BT 5.3
          </span>
        </button>

        {/* Option 3: عبر رمز الاستجابة السريعة (QR Code) */}
        <button
          onClick={() => {
            onSelectMethod('qr');
            onClose();
          }}
          className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-slate-800/90 transition-colors text-right group cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-950/80 border border-emerald-700/60 text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-all">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                {isAr ? 'رمز الاستجابة السريعة (QR Code)' : 'QR Code Scan'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {isAr ? 'مسح بالكاميرا للتنزيل الفوري عبر المتصفح' : 'Instant camera scan & browser download'}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 shrink-0">
            {isAr ? 'فوري' : 'Instant'}
          </span>
        </button>
      </div>
    </div>
  );
};
