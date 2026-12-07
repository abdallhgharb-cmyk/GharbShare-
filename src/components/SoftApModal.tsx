import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Smartphone,
  Wifi,
  Key,
  Zap,
  Download,
  Copy,
  Check,
  ShieldCheck,
  Globe,
  Radio
} from 'lucide-react';
import { soundEffects } from '../utils/audio';

interface SoftApModalProps {
  onClose: () => void;
  deviceName: string;
  gatewayIp?: string;
}

export const SoftApModal: React.FC<SoftApModalProps> = ({
  onClose,
  deviceName,
  gatewayIp = '192.168.43.1',
}) => {
  const [ultraSpeed, setUltraSpeed] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const ssid = 'GharbShare-SoftAP-6990';
  const pin = 'gharb355093';
  const apkDownloadUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/GharbShare_v2.7.apk`
      : `http://${gatewayIp}:3000/GharbShare_v2.7.apk`;

  useEffect(() => {
    if (canvasRef.current) {
      const qrData = `WIFI:S:${ssid};T:WPA;P:${pin};;`;
      QRCode.toCanvas(
        canvasRef.current,
        qrData,
        {
          width: 210,
          margin: 1.5,
          color: {
            dark: '#020617',
            light: '#ffffff',
          },
        },
        (err) => {
          if (err) console.error(err);
        }
      );
    }
  }, [ssid, pin]);

  const copyApkLink = () => {
    navigator.clipboard.writeText(apkDownloadUrl);
    soundEffects.playClick();
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in overflow-y-auto pb-10">
      {/* Top Header (Matching Screenshots 6 & 10) */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950/90 sticky top-0 z-20 backdrop-blur-md">
        <button
          onClick={onClose}
          type="button"
          className="p-2 rounded-xl text-slate-300 hover:text-white"
          title="رجوع"
        >
          <ArrowRight size={22} />
        </button>

        <h3 className="text-base font-bold text-white">اتصال (SoftAP & QR)</h3>

        <div className="flex items-center gap-2">
          <Smartphone size={20} className="text-slate-400" />
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center max-w-sm mx-auto w-full p-4 text-center">
        {/* Notice Subtitle (Matching Screenshot 6) */}
        <p className="text-xs text-slate-400 leading-relaxed my-2 px-2">
          امسح ضوئياً رمز الاستجابة السريعة الخاص بي أو انقر فوق نقطة اتصال Wi-Fi الخاصة بي للاتصال.
        </p>

        {/* QR & Hotspot Card (Matching Screenshot 6) */}
        <div className="w-full bg-white text-slate-950 rounded-3xl p-5 shadow-2xl my-3 flex flex-col items-center border-4 border-slate-800">
          {/* Avatar & User Details */}
          <div className="w-14 h-14 rounded-full bg-purple-100 border-2 border-purple-300 flex items-center justify-center text-2xl -mt-9 shadow-md">
            🍇
          </div>
          <span className="text-[11px] font-bold text-slate-600 mt-1">user94871376742</span>

          {/* SSID & Password */}
          <div className="flex items-center gap-1.5 font-black text-base text-slate-900 mt-1">
            <span>{ssid}</span>
            <Wifi size={18} className="text-blue-600" />
          </div>
          <div className="flex items-center gap-1 text-xs font-mono font-bold text-slate-500 mb-2">
            <span>{pin}</span>
            <Key size={13} />
          </div>

          {/* Large Canvas QR Code */}
          <div className="p-2 bg-slate-50 rounded-2xl border border-slate-200 shadow-inner">
            <canvas ref={canvasRef} className="rounded-lg block" />
          </div>

          {/* Ultra Speed Switch (Matching Screenshot 6) */}
          <div className="w-full mt-4 flex items-center justify-between p-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={ultraSpeed}
                onChange={(e) => setUltraSpeed(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
            </label>
            <div className="flex items-center gap-1">
              <span>الوضع فائق السرعة</span>
              <Zap size={14} className="text-emerald-600 fill-current" />
            </div>
          </div>
        </div>

        {/* Detailed SoftAP Info Box (Matching Screenshot 10) */}
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 text-right my-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              القناة : 6 (2.4GHz)
            </span>
            <span className="text-xs font-bold text-cyan-400 flex items-center gap-1">
              <Radio size={14} />
              <span>نقطة اتصال مستقلة برمجياً (True SoftAP)</span>
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between font-mono-numbers">
              <span className="text-cyan-300 font-bold">{ssid}</span>
              <span className="text-slate-500">اسم الشبكة:</span>
            </div>
            <div className="flex justify-between font-mono-numbers">
              <span className="text-cyan-300 font-bold">{pin}</span>
              <span className="text-slate-500">كلمة المرور المؤقتة:</span>
            </div>
            <div className="flex justify-between font-mono-numbers">
              <span className="text-cyan-300 font-bold">{gatewayIp}</span>
              <span className="text-slate-500">عنوان البوابة والـ IP:</span>
            </div>
          </div>
        </div>

        {/* Direct APK Server Box (Matching Screenshot 10) */}
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 text-right my-2">
          <div className="flex items-center justify-between mb-1.5">
            <button
              onClick={copyApkLink}
              type="button"
              className="flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-bold"
            >
              {copiedLink ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
            <span className="text-xs font-bold text-white flex items-center gap-1">
              <Download size={14} className="text-blue-400" />
              <span>خادم تنزيل APK المباشر (المنفذ 2999 بدون نت)</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mb-2">
            يمكن لأي هاتف متصل بنقطة الاتصال فتح هذا الرابط في المتصفح لتنزيل تطبيق غارب شار APK فورياً:
          </p>
          <div className="p-2 rounded-xl bg-slate-950 font-mono text-[11px] text-emerald-400 break-all dir-ltr text-left border border-slate-800">
            {apkDownloadUrl}
          </div>
        </div>
      </div>
    </div>
  );
};
