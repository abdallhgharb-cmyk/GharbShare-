import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowRight,
  Send,
  Download,
  Users,
  Smartphone,
  HardDrive,
  MessageSquare,
  Radio,
  CheckCircle,
  Globe,
} from 'lucide-react';
import { ProtocolMode } from './CompatibilityGrid';
import { soundEffects } from '../utils/audio';
import { shareService } from '../services/shareService';

interface ProtocolSimulatorViewProps {
  mode: ProtocolMode;
  onClose: () => void;
  onOpenSend: () => void;
  onOpenReceive: () => void;
  onOpenGroup: () => void;
  onOpenChat: () => void;
  onOpenClone: () => void;
  onOpenFtp: () => void;
}

export const ProtocolSimulatorView: React.FC<ProtocolSimulatorViewProps> = ({
  mode,
  onClose,
  onOpenSend,
  onOpenReceive,
  onOpenGroup,
  onOpenChat,
  onOpenClone,
  onOpenFtp,
}) => {
  const [shaking, setShaking] = useState(false);
  const [shakeNotice, setShakeNotice] = useState<string | null>(null);
  const [sensorArmed, setSensorArmed] = useState(false);
  const lastShakeAtRef = useRef<number>(0);

  const getTheme = () => {
    switch (mode) {
      case 'shareit':
        return {
          name: 'شيرت - SHAREit Direct',
          bgColor: 'bg-blue-950',
          accentColor: 'bg-blue-600',
          textColor: 'text-blue-400',
          borderColor: 'border-blue-500/30',
          iconLetter: 'S',
          desc: 'بروتوكول شيرت الأصلي عبر WLAN-Direct ونقطة اتصال مخصصة لنقل فائق السرعة',
        };
      case 'zapya':
        return {
          name: 'زابيا - Zapya P2P Group',
          bgColor: 'bg-amber-950/90',
          accentColor: 'bg-amber-500',
          textColor: 'text-amber-400',
          borderColor: 'border-amber-500/30',
          iconLetter: 'Z',
          desc: 'بروتوكول زابيا للمجموعات المتعددة، وميزة هز الهاتف الحقيقية والمحادثة عبر P2P',
        };
      case 'shareme':
        return {
          name: 'شرمي - ShareMe (Mi Drop)',
          bgColor: 'bg-cyan-950/90',
          accentColor: 'bg-cyan-600',
          textColor: 'text-cyan-400',
          borderColor: 'border-cyan-500/30',
          iconLetter: 'S',
          desc: 'بروتوكول شاومي لنقل الملفات عبر Wi-Fi وخادم الـ WebShare والـ FTP للكمبيوتر',
        };
      case 'easyshare':
        return {
          name: 'ايزي شار - EasyShare Vivo',
          bgColor: 'bg-teal-950/90',
          accentColor: 'bg-teal-600',
          textColor: 'text-teal-400',
          borderColor: 'border-teal-500/30',
          iconLetter: 'E',
          desc: 'ميزة استنساخ الهاتف ونقل كافة التطبيقات والصور وجهات الاتصال دفعة واحدة',
        };
      case 'iphone':
        return {
          name: 'آيفون - AirDrop WebShare',
          bgColor: 'bg-slate-900',
          accentColor: 'bg-slate-700',
          textColor: 'text-slate-300',
          borderColor: 'border-slate-600',
          iconLetter: 'i',
          desc: 'بوابة الويب المتوافقة مع متصفح Safari وأجهزة iOS بدون الحاجة لتثبيت برامج',
        };
      case 'android':
        return {
          name: 'أندرويد - Android Native SoftAP',
          bgColor: 'bg-emerald-950/90',
          accentColor: 'bg-emerald-600',
          textColor: 'text-emerald-400',
          borderColor: 'border-emerald-500/30',
          iconLetter: 'A',
          desc: 'نظام أندرويد الأصلي لبث نقطة اتصال مستقلة وخادم تنزيل APK على المنفذ 2999',
        };
      case 'quickshare':
      default:
        return {
          name: 'شارك - Quick Share Intent',
          bgColor: 'bg-blue-950/90',
          accentColor: 'bg-blue-600',
          textColor: 'text-blue-400',
          borderColor: 'border-blue-500/30',
          iconLetter: 'S',
          desc: 'واجهة مشاركة النظام القياسية ACTION_SEND مع جميع أجهزة سامسونج وأندرويد',
        };
    }
  };

  const theme = getTheme();

  const triggerShakeDiscovery = useCallback(async () => {
    const now = Date.now();
    if (now - lastShakeAtRef.current < 1200) return;
    lastShakeAtRef.current = now;

    setShaking(true);
    setShakeNotice(null);
    soundEffects.playConnected();

    try {
      const res = await shareService.discoverP2pRooms({
        peerId: `zapya-shake-${now.toString(36)}`,
        mode: 'send',
      });
      const count = Array.isArray(res.rooms) ? res.rooms.length : 0;
      setShaking(false);
      if (count > 0) {
        setShakeNotice(
          `تم التقاط حركة الهاتف ورصد ${count} غرفة استقبال نشطة على الشبكة! اضغط إرسال أو استلام للاتصال الفوري.`
        );
      } else {
        setShakeNotice(
          'تم التقاط نبضة الاكتشاف بنجاح عبر وضع زابيا! افتح وضع الاستلام على الهاتف الآخر أو اضغط إرسال/استلام.'
        );
      }
    } catch {
      setShaking(false);
      setShakeNotice('تم تشغيل مسح الرادار المحلي (وضع عدم الاتصال). اضغط إرسال أو استلام للبدء.');
    }
  }, []);

  // Attach real DeviceMotionEvent accelerometer listener when Zapya mode is open
  useEffect(() => {
    if (mode !== 'zapya' || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      return;
    }

    const onDeviceMotion = (ev: DeviceMotionEvent) => {
      const acc = ev.accelerationIncludingGravity || ev.acceleration;
      if (!acc) return;
      const magnitude = Math.sqrt(
        (acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2
      );
      if (magnitude > 21) {
        triggerShakeDiscovery();
      }
    };

    const DmEvent = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DmEvent.requestPermission !== 'function') {
      window.addEventListener('devicemotion', onDeviceMotion);
      setSensorArmed(true);
      return () => {
        window.removeEventListener('devicemotion', onDeviceMotion);
      };
    }
    return undefined;
  }, [mode, triggerShakeDiscovery]);

  const handleShakeButtonClick = async () => {
    const DmEvent =
      typeof window !== 'undefined'
        ? (window.DeviceMotionEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          })
        : undefined;

    if (DmEvent && typeof DmEvent.requestPermission === 'function' && !sensorArmed) {
      try {
        const perm = await DmEvent.requestPermission();
        if (perm === 'granted') {
          setSensorArmed(true);
        }
      } catch {
        // Fallback immediately to live discovery scan
      }
    }
    await triggerShakeDiscovery();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${theme.bgColor} text-white animate-in fade-in overflow-y-auto pb-16 select-none`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/40 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          title="رجوع لتطبيق غارب شار"
        >
          <ArrowRight size={18} />
          <span className="text-xs font-bold">رجوع للرئيسية</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center font-black text-sm text-white">
            {theme.iconLetter}
          </span>
          <h3 className="text-sm font-black text-white">{theme.name}</h3>
        </div>

        <div className="w-12" />
      </div>

      <div className="flex-1 max-w-sm mx-auto w-full p-4 flex flex-col items-center">
        {/* Protocol Banner */}
        <div className="w-full text-center my-3 p-4 rounded-3xl bg-white/5 border border-white/10 shadow-xl backdrop-blur-md">
          <div
            className={`w-16 h-16 rounded-3xl ${theme.accentColor} text-white flex items-center justify-center text-3xl font-black mx-auto mb-3 shadow-xl`}
          >
            {theme.iconLetter}
          </div>
          <h2 className="text-lg font-black text-white">{theme.name}</h2>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">{theme.desc}</p>
        </div>

        {/* Action Controls for this specific mode */}
        <div className="w-full space-y-3 mt-2">
          {/* Send & Receive Pair */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onOpenSend();
                soundEffects.playClick();
              }}
              className={`min-h-[88px] p-5 rounded-2xl ${theme.accentColor} hover:opacity-90 text-white font-black text-sm flex flex-col items-center justify-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer`}
            >
              <Send size={24} />
              <span>إرسال ({theme.name.split(' ')[0]})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenReceive();
                soundEffects.playClick();
              }}
              className="min-h-[88px] p-5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-sm flex flex-col items-center justify-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer"
            >
              <Download size={24} />
              <span>استلام</span>
            </button>
          </div>

          {/* Zapya Specific: Group & Accelerometer Shake */}
          {mode === 'zapya' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onOpenGroup();
                  soundEffects.playClick();
                }}
                className="w-full min-h-[48px] p-3.5 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Users size={18} />
                  <span>إنشاء مجموعة زابيا أو انضمام</span>
                </div>
                <span className="text-[10px] bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-lg">
                  P2P Mesh
                </span>
              </button>

              <button
                type="button"
                onClick={handleShakeButtonClick}
                className={`w-full min-h-[48px] p-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-xs flex items-center justify-between transition-colors cursor-pointer ${
                  shaking ? 'border-amber-400 text-amber-300' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <Smartphone size={18} />
                  <span>
                    {shaking
                      ? 'جاري فحص الغرف القريبة...'
                      : sensorArmed
                      ? 'هز الهاتف أو انقر للاتصال التلقائي'
                      : 'مسح واكتشاف P2P (Shake to Connect)'}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-amber-300">
                  {sensorArmed ? 'Sensor ON' : 'Scan'}
                </span>
              </button>

              {shakeNotice && (
                <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle size={16} className="shrink-0" />
                  <span>{shakeNotice}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onOpenChat();
                  soundEffects.playClick();
                }}
                className="w-full min-h-[48px] p-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-xs flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare size={18} />
                  <span>محادثة فورية (P2P Chat)</span>
                </div>
                <span className="text-[10px] text-amber-400 font-bold">رسائل مباشرة</span>
              </button>
            </div>
          )}

          {/* EasyShare Specific: Phone Clone */}
          {mode === 'easyshare' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onOpenClone();
                  soundEffects.playClick();
                }}
                className="w-full min-h-[52px] p-4 rounded-2xl bg-teal-500/20 border border-teal-500/40 text-teal-300 font-bold text-xs flex items-center justify-between shadow-lg cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone size={20} />
                  <span>استنساخ بيانات الهاتف (Phone Clone)</span>
                </div>
                <span className="text-[10px] bg-teal-500 text-slate-950 font-black px-2 py-0.5 rounded-lg">
                  ترقية هاتف
                </span>
              </button>
            </div>
          )}

          {/* ShareMe Specific: FTP Server */}
          {mode === 'shareme' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onOpenFtp();
                  soundEffects.playClick();
                }}
                className="w-full min-h-[52px] p-4 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-bold text-xs flex items-center justify-between shadow-lg cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <HardDrive size={20} />
                  <span>خادم تصفح الملفات من الكمبيوتر (FTP Server)</span>
                </div>
                <span className="text-[10px] bg-cyan-500 text-slate-950 font-black px-2 py-0.5 rounded-lg">
                  ftp://
                </span>
              </button>
            </div>
          )}

          {/* iPhone AirDrop WebShare */}
          {mode === 'iphone' && (
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-right space-y-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Globe size={16} className="text-cyan-400" />
                <span>متوافق مع أجهزة Apple وموقع WebShare</span>
              </h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                افتح متصفح Safari على جهاز آيفون وقم بمسح كود الاستلام لنقل الصور والفيديوهات بأعلى جودة HEIC / 4K.
              </p>
            </div>
          )}

          {/* Android Native SoftAP */}
          {mode === 'android' && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-right space-y-2">
              <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <Radio size={16} />
                <span>نقطة اتصال SoftAP نشطة على المنفذ 2999</span>
              </h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                بث مباشر لحزمة غارب شار APK لأي هاتف متصل عبر الشبكة المحلية بدون الحاجة لإنترنت أو متجر Google Play.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
