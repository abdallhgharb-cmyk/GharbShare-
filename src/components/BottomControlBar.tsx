import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  X,
  SlidersHorizontal,
  Download,
  QrCode,
  Wifi,
  Bluetooth,
  FileCheck2,
  Lock,
  Send,
  Globe,
  Menu,
  Film,
  Music,
  Image as ImageIcon,
  FileText,
  Users,
  Archive,
} from 'lucide-react';
import { SharedFile } from '../types';
import { soundEffects } from '../utils/audio';

export type ActiveMediaKind = 'video' | 'audio' | 'photo' | 'doc' | null;

interface BottomControlBarProps {
  lang: 'ar' | 'en';
  hasOpenMediaOrModal: boolean;
  activeMediaKind: ActiveMediaKind;
  activeMediaFile: SharedFile | null;
  isOptionsOpen: boolean;
  onToggleOptions: () => void;
  onCloseOptions: () => void;
  onBack: () => void;
  onCloseAllAndHome: () => void;
  onDownloadMedia?: (file: SharedFile) => void;
  onShareMediaMethod?: (method: 'wifi' | 'bluetooth' | 'qr', file: SharedFile) => void;
  onConvertToPdf?: (file?: SharedFile | null) => void;
  onOpenSend: () => void;
  onOpenWebShare: () => void;
  onOpenVault: () => void;
  onOpenDrawer: () => void;
  onOpenGroupBroadcast?: () => void;
  onDownloadBundle?: () => void;
  isDownloadingBundle?: boolean;
}

export const BottomControlBar: React.FC<BottomControlBarProps> = ({
  lang,
  hasOpenMediaOrModal,
  activeMediaKind,
  activeMediaFile,
  isOptionsOpen,
  onToggleOptions,
  onCloseOptions,
  onBack,
  onCloseAllAndHome,
  onDownloadMedia,
  onShareMediaMethod,
  onConvertToPdf,
  onOpenSend,
  onOpenWebShare,
  onOpenVault,
  onOpenDrawer,
  onOpenGroupBroadcast,
  onDownloadBundle,
  isDownloadingBundle = false,
}) => {
  const isAr = lang === 'ar';
  const menuRef = useRef<HTMLDivElement>(null);

  // Close quick options menu when clicking outside
  useEffect(() => {
    if (!isOptionsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onCloseOptions();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOptionsOpen, onCloseOptions]);

  const mediaBadgeLabel = () => {
    switch (activeMediaKind) {
      case 'video':
        return isAr ? 'إغلاق الفيديو' : 'Close Video';
      case 'photo':
        return isAr ? 'إغلاق الصورة' : 'Close Photo';
      case 'audio':
        return isAr ? 'إغلاق الصوت' : 'Close Music';
      case 'doc':
        return isAr ? 'إغلاق المستند' : 'Close Doc';
      default:
        return hasOpenMediaOrModal
          ? isAr
            ? 'إغلاق والعودة'
            : 'Close & Home'
          : isAr
          ? 'الرئيسية'
          : 'Home';
    }
  };

  return (
    <div ref={menuRef} className="fixed bottom-0 left-0 right-0 z-[70] pointer-events-none">
      {/* Quick Options Popover Menu (above bottom bar) */}
      {isOptionsOpen && (
        <div className="max-w-md mx-auto px-4 pb-3 pointer-events-auto animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/80 rounded-3xl p-4 shadow-2xl space-y-3 text-right">
            {/* Active Media Contextual Section */}
            {activeMediaFile && (
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                      {activeMediaKind === 'video' && <Film className="w-4 h-4" />}
                      {activeMediaKind === 'audio' && <Music className="w-4 h-4" />}
                      {activeMediaKind === 'photo' && <ImageIcon className="w-4 h-4" />}
                      {(!activeMediaKind || activeMediaKind === 'doc') && (
                        <FileText className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {activeMediaFile.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {activeMediaFile.sizeFormatted} • {activeMediaFile.extension}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playClick();
                      onCloseOptions();
                      onCloseAllAndHome();
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 text-[11px] font-bold shrink-0 whitespace-nowrap"
                  >
                    {isAr ? 'إغلاق المشغل' : 'Close Media'}
                  </button>
                </div>

                {/* Contextual Media Quick Actions */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {onDownloadMedia && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        onDownloadMedia(activeMediaFile);
                        onCloseOptions();
                      }}
                      className="min-h-[42px] px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تنزيل' : 'Download'}</span>
                    </button>
                  )}

                  {onShareMediaMethod && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.playClick();
                          onCloseOptions();
                          onShareMediaMethod('qr', activeMediaFile);
                        }}
                        className="min-h-[42px] px-2.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>{isAr ? 'رمز QR' : 'QR Share'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.playClick();
                          onCloseOptions();
                          onShareMediaMethod('wifi', activeMediaFile);
                        }}
                        className="min-h-[42px] px-2.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Wifi className="w-3.5 h-3.5" />
                        <span>{isAr ? 'واي فاي' : 'Wi-Fi'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.playClick();
                          onCloseOptions();
                          onShareMediaMethod('bluetooth', activeMediaFile);
                        }}
                        className="min-h-[42px] px-2.5 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 border border-blue-500/30 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Bluetooth className="w-3.5 h-3.5" />
                        <span>{isAr ? 'بلوتوث' : 'Bluetooth'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* General Quick Share & Tools Shortcuts */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1">
                {isAr ? 'خيارات المشاركة والأدوات السريعة' : 'Quick Share & Tools'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    onCloseOptions();
                    onOpenSend();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-cyan-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 text-cyan-500 shrink-0" />
                  <span>{isAr ? 'إرسال ملفات' : 'Send Files'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    onCloseOptions();
                    onOpenWebShare();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-indigo-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Globe className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>{isAr ? 'بوابة الويب' : 'WebShare'}</span>
                </button>

                {onConvertToPdf && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playClick();
                      onCloseOptions();
                      onConvertToPdf(activeMediaFile);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-amber-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <FileCheck2 className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>{isAr ? 'محول PDF' : 'PDF Studio'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    onCloseOptions();
                    onOpenVault();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-emerald-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{isAr ? 'الخزانة المشفرة' : 'Vault'}</span>
                </button>

                {onOpenGroupBroadcast && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playClick();
                      onCloseOptions();
                      onOpenGroupBroadcast();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-purple-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Users className="w-4 h-4 text-purple-500 shrink-0" />
                    <span>{isAr ? 'بث QR جماعي' : 'Group QR'}</span>
                  </button>
                )}

                {onDownloadBundle ? (
                  <button
                    type="button"
                    disabled={isDownloadingBundle}
                    onClick={() => {
                      soundEffects.playClick();
                      onCloseOptions();
                      onDownloadBundle();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-teal-500/15 disabled:opacity-60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Archive className="w-4 h-4 text-teal-500 shrink-0" />
                    <span>
                      {isDownloadingBundle
                        ? isAr
                          ? 'جاري التنزيل...'
                          : 'Downloading...'
                        : isAr
                        ? 'حزمة التطبيق ZIP'
                        : 'App Bundle ZIP'}
                    </span>
                  </button>
                ) : (
                  <a
                    href="/api/download/full-project"
                    download="GharbShare_Complete_Bundle.zip"
                    onClick={() => {
                      soundEffects.playClick();
                      onCloseOptions();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-teal-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Archive className="w-4 h-4 text-teal-500 shrink-0" />
                    <span>{isAr ? 'حزمة التطبيق ZIP' : 'App Bundle ZIP'}</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    onCloseOptions();
                    onOpenDrawer();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-xs font-bold flex items-center gap-2 transition-colors col-span-2 sm:col-span-3 whitespace-nowrap justify-center"
                >
                  <Menu className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'كافة الأدوات والقائمة الجانبية' : 'All Tools & Menu'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom 3-Button Navigation & Media Bar */}
      <nav
        aria-label={isAr ? 'شريط التحكم السفلي' : 'Bottom Control Bar'}
        className="pointer-events-auto bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800/90 shadow-[0_-6px_24px_rgba(0,0,0,0.16)]"
      >
        <div className="max-w-3xl mx-auto px-4 h-16 grid grid-cols-3 items-center gap-2">
          {/* 1. زر الرجوع (Back Button) */}
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onBack();
              }}
              className="min-h-[46px] min-w-[88px] px-3.5 py-2 rounded-2xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              title={isAr ? 'رجوع' : 'Back'}
              aria-label={isAr ? 'رجوع' : 'Back'}
            >
              {isAr ? (
                <ArrowRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              ) : (
                <ArrowLeft className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              )}
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
          </div>

          {/* 2. زر الوسط علامة X لإغلاق الفيديو أو الصور أو الموسيقى والعودة للرئيسية */}
          <div className="flex flex-col items-center justify-center">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onCloseAllAndHome();
              }}
              title={
                hasOpenMediaOrModal
                  ? isAr
                    ? 'إغلاق الفيديو أو الصور أو الموسيقى والعودة للرئيسية'
                    : 'Close active media & return home'
                  : isAr
                  ? 'العودة للشاشة الرئيسية'
                  : 'Home'
              }
              aria-label={mediaBadgeLabel()}
              className={`min-h-[48px] min-w-[96px] px-4 py-1.5 rounded-2xl flex items-center justify-center gap-1.5 font-black text-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                hasOpenMediaOrModal
                  ? 'bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white shadow-lg shadow-rose-500/30 border border-rose-400/50'
                  : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700/80 shadow-md'
              }`}
            >
              <X className="w-5 h-5 stroke-[2.5] shrink-0" />
              <span className="text-[11px]">{mediaBadgeLabel()}</span>
            </button>
          </div>

          {/* 3. زر الخيارات (Quick Options Button) */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onToggleOptions();
              }}
              aria-expanded={isOptionsOpen}
              className={`min-h-[46px] min-w-[88px] px-3.5 py-2 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                isOptionsOpen
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md shadow-cyan-500/20'
                  : 'bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
              }`}
              title={isAr ? 'خيارات سريعة' : 'Quick Options'}
              aria-label={isAr ? 'خيارات' : 'Options'}
            >
              <SlidersHorizontal
                className={`w-4 h-4 shrink-0 ${
                  isOptionsOpen ? 'text-slate-950' : 'text-cyan-600 dark:text-cyan-400'
                }`}
              />
              <span>{isAr ? 'خيارات' : 'Options'}</span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
};
