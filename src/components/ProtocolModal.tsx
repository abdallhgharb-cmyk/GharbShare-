import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Copy,
  QrCode,
  Power,
  Server,
  Wifi,
  ExternalLink,
} from 'lucide-react';
import { NetworkProtocol } from '../types';
import { QrCanvas } from './QrCanvas';
import { soundEffects } from '../utils/audio';

interface ProtocolModalProps {
  protocol: NetworkProtocol | null;
  onClose: () => void;
  onToggleStatus: (id: NetworkProtocol['id']) => void;
  lang: 'ar' | 'en';
  localIp?: string;
  onOpenFtpModal?: () => void;
  onOpenWebShareModal?: () => void;
}

export const ProtocolModal: React.FC<ProtocolModalProps> = ({
  protocol,
  onClose,
  onToggleStatus,
  lang,
  localIp = '192.168.1.105',
  onOpenFtpModal,
  onOpenWebShareModal,
}) => {
  const isAr = lang === 'ar';
  const [copied, setCopied] = useState(false);
  const [port, setPort] = useState(protocol?.port || 8080);
  const [requireAuth, setRequireAuth] = useState(false);
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    if (protocol) {
      setPort(protocol.port);
    }
  }, [protocol]);

  if (!protocol) return null;

  const connectionUrl =
    protocol.id === 'http' && typeof window !== 'undefined'
      ? window.location.origin
      : `${protocol.protocolPrefix}${localIp}:${port}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(connectionUrl);
    soundEffects.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-slate-100">
        {/* Top header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${protocol.color} flex items-center justify-center text-white shadow-lg`}>
              <Server className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">
                  {isAr ? protocol.nameAr : protocol.name}
                </h3>
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                    protocol.status === 'active'
                      ? 'bg-emerald-950/70 text-emerald-400 border-emerald-800'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {protocol.status === 'active' ? (isAr ? 'خادم متصل' : 'Active') : (isAr ? 'متوقف' : 'Stopped')}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isAr ? protocol.descriptionAr : protocol.description}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Server State Switch Banner */}
        <div className="flex items-center justify-between p-4 bg-slate-950 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${protocol.status === 'active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
              <Power className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">
                {isAr ? 'حالة تشغيل الخدمة' : 'Service Power State'}
              </div>
              <div className="text-xs text-slate-400">
                {protocol.status === 'active'
                  ? (isAr ? 'الخادم يستمع للطلبات عبر الشبكة' : 'Server is listening for connections')
                  : (isAr ? 'الخادم متوقف حالياً عن العمل' : 'Server is currently offline')}
              </div>
            </div>
          </div>

          <button
            onClick={() => onToggleStatus(protocol.id)}
            type="button"
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              protocol.status === 'active'
                ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold shadow-lg shadow-cyan-500/20'
            }`}
          >
            {protocol.status === 'active' ? (isAr ? 'إيقاف الخادم' : 'Stop') : (isAr ? 'تشغيل الخادم' : 'Start')}
          </button>
        </div>

        {/* Connection Address & 1-Click Copy */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span>{isAr ? 'عنوان الاتصال المباشر على الشبكة المحلية:' : 'Local Network URL:'}</span>
            <span className="text-[11px] font-mono text-cyan-400">{protocol.speedRating}</span>
          </label>
          <div className="flex items-center gap-2 p-2.5 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs md:text-sm">
            <span className="flex-1 text-cyan-300 select-all overflow-x-auto whitespace-nowrap">
              {connectionUrl}
            </span>
            <button
              onClick={handleCopy}
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/60 transition-colors shrink-0"
              title={isAr ? 'نسخ العنوان' : 'Copy URL'}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span className="text-xs">{copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
            </button>
          </div>
        </div>

        {/* Port & Authentication Settings */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl space-y-1">
            <label className="text-[11px] text-slate-400 font-medium">
              {isAr ? 'منفذ الاتصال (Port)' : 'Port Number'}
            </label>
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(parseInt(e.target.value, 10) || 8080)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl space-y-1 flex flex-col justify-between">
            <label className="text-[11px] text-slate-400 font-medium">
              {isAr ? 'المصادقة وكلمة المرور' : 'Authentication'}
            </label>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">
                {requireAuth ? (isAr ? 'مطلوبة' : 'Enabled') : (isAr ? 'دخول مجهول' : 'Anonymous')}
              </span>
              <button
                type="button"
                onClick={() => setRequireAuth(!requireAuth)}
                className={`w-9 h-5 rounded-full transition-colors relative ${requireAuth ? 'bg-cyan-500' : 'bg-slate-700'}`}
              >
                <div className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform ${requireAuth ? 'right-1' : 'left-1'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Quick launcher for FTP or WebShare */}
        {(protocol.id === 'ftp' && onOpenFtpModal) || (protocol.id === 'http' && onOpenWebShareModal) ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              if (protocol.id === 'ftp') onOpenFtpModal?.();
              if (protocol.id === 'http') onOpenWebShareModal?.();
            }}
            className="w-full py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            <span>
              {protocol.id === 'ftp'
                ? (isAr ? 'فتح لوحة تحكم خادم FTP الكاملة' : 'Open Full FTP Server Panel')
                : (isAr ? 'فتح بوابة WebShare ومشاركة الملفات' : 'Open WebShare Browser Portal')}
            </span>
          </button>
        ) : null}

        {/* Real QR Code Toggle for Quick Connection */}
        <div className="flex flex-col items-center gap-3 pt-1">
          <button
            onClick={() => setShowQR(!showQR)}
            type="button"
            className="flex items-center gap-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
          >
            <QrCode className="w-4 h-4" />
            <span>{showQR ? (isAr ? 'إخفاء رمز QR' : 'Hide QR') : (isAr ? 'عرض رمز QR للمسح من الهاتف' : 'Show QR Code for Phone/TV')}</span>
          </button>

          {showQR && (
            <div className="p-4 bg-white rounded-2xl shadow-xl flex flex-col items-center gap-2 animate-in zoom-in-95 duration-200">
              <QrCanvas value={connectionUrl} size={160} darkColor="#0f172a" lightColor="#ffffff" />
              <span className="text-[10px] font-mono text-slate-800 text-center font-semibold">
                {connectionUrl}
              </span>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
          <span className="flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isAr ? 'الأجهزة المتصلة حالياً:' : 'Active connections:'} </span>
            <strong className="text-white">{protocol.activeConnections}</strong>
          </span>

          <button
            onClick={onClose}
            type="button"
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-semibold text-white transition-colors"
          >
            {isAr ? 'تم وحفظ' : 'Done & Save'}
          </button>
        </div>
      </div>
    </div>
  );
};
