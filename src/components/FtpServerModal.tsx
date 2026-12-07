import React, { useState } from 'react';
import {
  HardDrive,
  ArrowRight,
  Power,
  Copy,
  Check,
  Laptop,
  Folder,
  ShieldCheck,
  Wifi
} from 'lucide-react';
import { soundEffects } from '../utils/audio';

interface FtpServerModalProps {
  onClose: () => void;
  ipAddress?: string;
}

export const FtpServerModal: React.FC<FtpServerModalProps> = ({
  onClose,
  ipAddress = '192.168.0.186',
}) => {
  const [isRunning, setIsRunning] = useState(true);
  const [copied, setCopied] = useState(false);

  const ftpUrl = `ftp://${ipAddress}:2121`;

  const copyUrl = () => {
    navigator.clipboard.writeText(ftpUrl);
    soundEffects.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleServer = () => {
    const next = !isRunning;
    setIsRunning(next);
    if (next) soundEffects.playConnected();
    else soundEffects.playClick();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in overflow-y-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="p-2 rounded-xl text-slate-300 hover:text-white"
          title="رجوع"
        >
          <ArrowRight size={22} />
        </button>

        <h3 className="text-base font-bold text-white flex items-center gap-1.5">
          <HardDrive size={18} className="text-sky-400" />
          <span>خادم FTP للكمبيوتر (ShareMe FTP)</span>
        </h3>

        <div className="w-8" />
      </div>

      <div className="flex-1 max-w-sm mx-auto w-full p-4 flex flex-col items-center justify-center text-center">
        {/* Server Status Icon */}
        <div
          className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 transition-all ${
            isRunning
              ? 'bg-sky-500/20 text-sky-400 shadow-xl shadow-sky-500/30 border-2 border-sky-400 animate-pulse'
              : 'bg-slate-900 text-slate-500 border border-slate-800'
          }`}
        >
          <HardDrive size={38} />
        </div>

        <h3 className="text-lg font-black text-white mb-1">
          {isRunning ? 'خادم FTP نشط وجاهز للاتصال' : 'خادم FTP متوقف'}
        </h3>
        <p className="text-xs text-slate-400 mb-6 leading-relaxed">
          تصفح وأدر ملفات الهاتف بالكامل من جهاز الكمبيوتر (Windows / Mac) عبر الشبكة المحلية بدون الحاجة لكابل USB.
        </p>

        {/* FTP Connection Details Box */}
        {isRunning && (
          <div className="w-full bg-slate-900 border border-slate-800 rounded-3xl p-5 mb-5 shadow-xl text-right space-y-3">
            <div>
              <span className="text-[10px] font-bold text-slate-400 block mb-1">عنوان خادم الـ FTP:</span>
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <button
                  onClick={copyUrl}
                  className="flex items-center gap-1 text-xs text-sky-400 font-bold"
                >
                  {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                </button>
                <span className="font-mono text-sm font-black text-sky-300 dir-ltr text-left">
                  {ftpUrl}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-300">
              <div className="flex justify-between">
                <span className="font-mono font-bold text-white">2121</span>
                <span className="text-slate-500">المنفذ (Port):</span>
              </div>
              <div className="flex justify-between">
                <span className="font-mono font-bold text-emerald-400">مفتوح بدون كلمة مرور</span>
                <span className="text-slate-500">الأمان:</span>
              </div>
              <div className="flex justify-between">
                <span className="font-mono text-[11px] text-slate-300">/storage/emulated/0/</span>
                <span className="text-slate-500">مسار الذاكرة:</span>
              </div>
            </div>
          </div>
        )}

        {/* Windows / Mac Steps Guide */}
        <div className="w-full bg-slate-900/60 border border-slate-800 rounded-2xl p-4 mb-6 text-right text-xs space-y-2 text-slate-300">
          <h5 className="font-bold text-white flex items-center gap-1.5 mb-1">
            <Laptop size={15} className="text-sky-400" />
            <span>كيف تفتح ذاكرة الهاتف من الكمبيوتر؟</span>
          </h5>
          <ol className="space-y-1.5 list-decimal list-inside text-[11px] text-slate-400">
            <li>تأكد أن الكمبيوتر والهاتف متصلان بنفس شبكة الـ Wi-Fi.</li>
            <li>افتح «مستكشف الملفات (File Explorer)» في ويندوز.</li>
            <li>اكتب في شريط العنوان بالأعلى: <code className="text-sky-300 font-bold">{ftpUrl}</code> واضغط Enter.</li>
          </ol>
        </div>

        {/* Power Toggle Button */}
        <button
          onClick={toggleServer}
          type="button"
          className={`w-full py-3.5 rounded-2xl font-black text-xs transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 ${
            isRunning
              ? 'bg-rose-500/20 border border-rose-500/40 text-rose-400 hover:bg-rose-500/30'
              : 'bg-sky-500 hover:bg-sky-400 text-slate-950 shadow-sky-500/20'
          }`}
        >
          <Power size={16} />
          <span>{isRunning ? 'إيقاف تشغيل خادم FTP' : 'تشغيل خادم FTP الآن'}</span>
        </button>
      </div>
    </div>
  );
};
