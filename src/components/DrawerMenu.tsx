import React from 'react';
import {
  X,
  Share2,
  Smartphone,
  MessageSquare,
  HardDrive,
  Lock,
  FileCheck2,
  Trash2,
  Download,
  Wifi,
  Radio,
  Globe,
  ShieldCheck,
  Zap,
  ArrowRight,
  History,
  Sparkles,
  Users,
  Archive,
  Activity,
} from 'lucide-react';
import { ProtocolMode } from './CompatibilityGrid';
import { soundEffects } from '../utils/audio';
import { BundleInfo } from '../services/shareService';
import { formatBytes } from '../utils/format';

interface DrawerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  ipAddress?: string;
  onSelectProtocol: (protocol: ProtocolMode) => void;
  onOpenPhoneClone: () => void;
  onOpenOfflineChat: () => void;
  onOpenFtpServer: () => void;
  onOpenVault: () => void;
  onOpenPdfConverter: () => void;
  onOpenCleaner: () => void;
  onOpenPermissions: () => void;
  onOpenDiagnostics?: () => void;
  onOpenHistory?: () => void;
  onOpenAiAssistant?: () => void;
  onOpenSoftAp?: () => void;
  onOpenGroupBroadcast?: () => void;
  bundleInfo?: BundleInfo | null;
  isDownloadingBundle?: boolean;
  onDownloadBundle?: () => void;
}

export const DrawerMenu: React.FC<DrawerMenuProps> = ({
  isOpen,
  onClose,
  ipAddress = '192.168.1.105',
  onSelectProtocol,
  onOpenPhoneClone,
  onOpenOfflineChat,
  onOpenFtpServer,
  onOpenVault,
  onOpenPdfConverter,
  onOpenCleaner,
  onOpenPermissions,
  onOpenDiagnostics,
  onOpenHistory,
  onOpenAiAssistant,
  onOpenSoftAp,
  onOpenGroupBroadcast,
  bundleInfo,
  isDownloadingBundle = false,
  onDownloadBundle,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
      <div
        className="relative w-80 max-w-[85vw] h-full bg-slate-950 border-r border-slate-900 shadow-2xl flex flex-col overflow-y-auto animate-in slide-in-from-right duration-200"
      >
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-900 bg-slate-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-slate-950 flex items-center justify-center font-black text-sm shadow-md">
              GS
            </div>
            <div>
              <h3 className="text-sm font-black text-white">غارب شار Super-App</h3>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono-numbers">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>IP: {ipAddress}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-5 flex-1">
          {/* Applications Compatibility Modes */}
          <div>
            <span className="text-[10px] font-black uppercase text-slate-500 block mb-2 px-1">
              أوضاع تطبيقات المشاركة
            </span>
            <div className="space-y-1">
              {[
                { id: 'shareit' as ProtocolMode, name: 'وضع شيرت (SHAREit)', color: 'text-blue-400', letter: 'S' },
                { id: 'zapya' as ProtocolMode, name: 'وضع زابيا (Zapya P2P)', color: 'text-amber-400', letter: 'Z' },
                { id: 'shareme' as ProtocolMode, name: 'وضع شرمي (ShareMe)', color: 'text-sky-400', letter: 'S' },
                { id: 'quickshare' as ProtocolMode, name: 'وضع شارك (Quick Share)', color: 'text-blue-300', letter: 'S' },
                { id: 'iphone' as ProtocolMode, name: 'وضع آيفون (AirDrop WebShare)', color: 'text-slate-300', letter: 'i' },
                { id: 'easyshare' as ProtocolMode, name: 'وضع ايزي شار (EasyShare)', color: 'text-teal-400', letter: 'E' },
                { id: 'android' as ProtocolMode, name: 'وضع أندرويد (SoftAP Direct)', color: 'text-emerald-400', letter: 'A' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onClose();
                    onSelectProtocol(item.id);
                    soundEffects.playConnected();
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-slate-200 transition-colors text-right"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-lg bg-slate-800 flex items-center justify-center font-black text-[10px] text-white">
                      {item.letter}
                    </span>
                    <span className={item.color}>{item.name}</span>
                  </div>
                  <ArrowRight size={14} className="text-slate-600 rtl:rotate-180" />
                </button>
              ))}
            </div>
          </div>

          {/* Advanced Power Tools */}
          <div>
            <span className="text-[10px] font-black uppercase text-slate-500 block mb-2 px-1">
              أدوات غارب شار المتقدمة
            </span>
            <div className="space-y-1.5">
              {/* Unified QR Group Broadcast */}
              {onOpenGroupBroadcast && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenGroupBroadcast();
                    soundEffects.playClick();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Users size={16} className="text-purple-400" />
                    <span>المشاركة الجماعية عبر QR موحد</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 font-bold">
                    بث حي
                  </span>
                </button>
              )}

              {/* Phone Clone */}
              <button
                onClick={() => {
                  onClose();
                  onOpenPhoneClone();
                  soundEffects.playClick();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone size={16} className="text-teal-400" />
                  <span>استنساخ الهاتف (Phone Clone)</span>
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-400 font-bold">
                  جديد
                </span>
              </button>

              {/* Offline Chat */}
              <button
                onClick={() => {
                  onClose();
                  onOpenOfflineChat();
                  soundEffects.playClick();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <MessageSquare size={16} className="text-amber-400" />
                  <span>محادثة فورية بدون نت (Offline Chat)</span>
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-bold">
                  P2P
                </span>
              </button>

              {/* Local FTP Server */}
              <button
                onClick={() => {
                  onClose();
                  onOpenFtpServer();
                  soundEffects.playClick();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <HardDrive size={16} className="text-sky-400" />
                  <span>خادم FTP للكمبيوتر بدون كابل</span>
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 font-bold">
                  FTP
                </span>
              </button>

              {/* Media Vault */}
              <button
                onClick={() => {
                  onClose();
                  onOpenVault();
                  soundEffects.playClick();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Lock size={16} className="text-emerald-400" />
                  <span>الخزانة المشفرة برمز PIN</span>
                </div>
              </button>

              {/* PDF Converter */}
              <button
                onClick={() => {
                  onClose();
                  onOpenPdfConverter();
                  soundEffects.playClick();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck2 size={16} className="text-amber-400" />
                  <span>محول الصور والمستندات إلى PDF</span>
                </div>
              </button>

              {/* Storage Cleaner */}
              <button
                onClick={() => {
                  onClose();
                  onOpenCleaner();
                  soundEffects.playClick();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Trash2 size={16} className="text-rose-400" />
                  <span>منظف الذاكرة ومسرع الهاتف</span>
                </div>
              </button>

              {onOpenSoftAp && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenSoftAp();
                    soundEffects.playClick();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Radio size={16} className="text-cyan-400" />
                    <span>نقطة اتصال SoftAP ورمز QR</span>
                  </div>
                </button>
              )}

              {onOpenHistory && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenHistory();
                    soundEffects.playClick();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <History size={16} className="text-emerald-400" />
                    <span>سجل النقل والمشاركة الكامل</span>
                  </div>
                </button>
              )}

              {onOpenAiAssistant && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenAiAssistant();
                    soundEffects.playClick();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles size={16} className="text-purple-400" />
                    <span>المساعد الذكي لفحص الملفات</span>
                  </div>
                </button>
              )}

              {/* Security & Permissions */}
              <button
                onClick={() => {
                  onClose();
                  onOpenPermissions();
                  soundEffects.playClick();
                }}
                className="w-full min-h-[42px] flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 text-xs font-bold text-white transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={16} className="text-blue-400" />
                  <span>الأذونات والأمان الجنائي</span>
                </div>
              </button>

              {onOpenDiagnostics && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenDiagnostics();
                    soundEffects.playClick();
                  }}
                  className="w-full min-h-[42px] flex items-center justify-between p-2.5 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/30 text-xs font-bold text-emerald-300 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Activity size={16} className="text-emerald-400" />
                    <span>مختبر الفحص والتشخيص الحي</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                    Audit
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Footer: Download Complete Project Archive (Source + dist) & Android ZIP */}
        <div className="p-4 border-t border-slate-900 bg-slate-900/40 space-y-2">
          {onDownloadBundle ? (
            <button
              type="button"
              disabled={isDownloadingBundle}
              onClick={() => {
                soundEffects.playClick();
                onDownloadBundle();
              }}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <Archive size={14} className="shrink-0" />
              <span className="whitespace-nowrap">
                {isDownloadingBundle
                  ? 'جاري تجهيز وتنزيل الحزمة...'
                  : 'تنزيل حزمة التطبيق الكاملة (ZIP)'}
              </span>
            </button>
          ) : (
            <a
              href="/api/download/full-project"
              download="GharbShare_Complete_Bundle.zip"
              className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <Archive size={14} className="shrink-0" />
              <span className="whitespace-nowrap">تنزيل حزمة التطبيق الكاملة (ZIP)</span>
            </a>
          )}

          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 tabular-nums">
            <span>المصدر + dist</span>
            {bundleInfo?.ready && bundleInfo.sizeBytes > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(bundleInfo.sizeBytes)}</span>
              </>
            )}
          </div>

          <a
            href="/api/download/android-project"
            download="GharbShare_Android_Project.zip"
            className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md"
          >
            <Download size={14} className="shrink-0" />
            <span className="whitespace-nowrap">تنزيل سورس كود أندرويد (ZIP)</span>
          </a>
        </div>
      </div>
    </div>
  );
};
