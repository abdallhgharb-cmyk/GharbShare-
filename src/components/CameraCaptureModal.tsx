import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  ArrowRight,
  Send,
  RefreshCw,
  QrCode,
  SwitchCamera,
  Upload,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { TransferFile } from '../types';
import { soundEffects } from '../utils/audio';
import { formatBytes } from '../utils/format';

interface CameraCaptureModalProps {
  onClose: () => void;
  onSendCapturedFile: (file: TransferFile) => void;
  onQrRoomDetected?: (codeOrGroup: { kind: 'room' | 'group'; code: string }) => void;
  lang?: 'ar' | 'en';
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  onClose,
  onSendCapturedFile,
  onQrRoomDetected,
  lang = 'ar',
}) => {
  const isAr = lang === 'ar';
  const [mode, setMode] = useState<'photo' | 'qr'>('photo');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedName, setCapturedName] = useState<string>('');
  const [cameraStatus, setCameraStatus] = useState<'starting' | 'live' | 'unavailable'>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [manualQrInput, setManualQrInput] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startLiveCamera = useCallback(async () => {
    stopCameraStream();
    setCameraStatus('starting');
    setCameraError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError(
        isAr
          ? 'الكاميرا المباشرة غير مدعومة في هذا المتصفح — يمكنك اختيار أو تصوير صورة من الجهاز.'
          : 'Live camera API unavailable; use device camera/file picker below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraStatus('live');
    } catch {
      setCameraStatus('unavailable');
      setCameraError(
        isAr
          ? 'تعذر فتح بث الكاميرا الحية (قد يكون محظوراً أو لا توجد كاميرا متصلة) — استخدم زر الالتقاط الاحتياطي.'
          : 'Unable to access live camera feed — use fallback photo capture button.'
      );
    }
  }, [facingMode, isAr, stopCameraStream]);

  useEffect(() => {
    if (!capturedImage) {
      startLiveCamera();
    }
    return () => {
      stopCameraStream();
    };
  }, [capturedImage, startLiveCamera, stopCameraStream]);

  const parseAndDispatchQr = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      setScannedResult(text);
      soundEffects.playConnected();

      try {
        if (text.startsWith('http://') || text.startsWith('https://')) {
          const url = new URL(text);
          const roomCode = url.searchParams.get('room');
          const groupCode = url.searchParams.get('group');
          if (groupCode && onQrRoomDetected) {
            onQrRoomDetected({ kind: 'group', code: groupCode });
            return;
          }
          if (roomCode && onQrRoomDetected) {
            onQrRoomDetected({ kind: 'room', code: roomCode });
            return;
          }
        }
      } catch {
        // Not a URL; check plain 6-digit PIN
      }

      const digitsMatch = text.match(/^\d{6}$/);
      if (digitsMatch && onQrRoomDetected) {
        onQrRoomDetected({ kind: 'room', code: digitsMatch[0] });
      }
    },
    [onQrRoomDetected]
  );

  // Live BarcodeDetector polling when in QR mode
  useEffect(() => {
    if (mode !== 'qr' || cameraStatus !== 'live' || scannedResult) return;
    const DetectorCtor = (window as any).BarcodeDetector;
    if (!DetectorCtor) return;

    let active = true;
    const detector = new DetectorCtor({ formats: ['qr_code'] });
    const interval = setInterval(async () => {
      if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          active = false;
          parseAndDispatchQr(String(codes[0].rawValue));
        }
      } catch {
        // Ignore single frame decode failures
      }
    }, 450);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [mode, cameraStatus, scannedResult, parseAndDispatchQr]);

  const handleSnapLiveFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedName(`Gharb_Cam_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`);
        setCapturedImage(url);
        stopCameraStream();
        soundEffects.playConnected();
      },
      'image/jpeg',
      0.92
    );
  };

  const handleFallbackInputCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setCapturedBlob(file);
    setCapturedName(file.name || `Camera_${Date.now()}.jpg`);
    setCapturedImage(objectUrl);
    stopCameraStream();
    soundEffects.playConnected();
  };

  const handleSend = () => {
    if (!capturedImage || !capturedBlob) return;
    const newFile: TransferFile = {
      id: `capture-${Date.now()}`,
      name: capturedName || `Camera_Capture_${Date.now()}.jpg`,
      size: capturedBlob.size,
      type: capturedBlob.type || 'image/jpeg',
      category: 'photos',
      blob: capturedBlob,
      url: capturedImage,
      previewUrl: capturedImage,
      selected: true,
      date: isAr ? 'الآن' : 'Now',
    };
    onSendCapturedFile(newFile);
    soundEffects.playClick();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white animate-in fade-in overflow-y-auto pb-24">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-900 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={() => {
            stopCameraStream();
            onClose();
          }}
          type="button"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
          title={isAr ? 'رجوع' : 'Back'}
        >
          <ArrowRight size={22} className={isAr ? '' : 'rotate-180'} />
        </button>

        <h3 className="text-base font-bold flex items-center gap-1.5">
          <Camera size={18} className="text-rose-500" />
          <span>{isAr ? 'الكاميرا ومسح الباركود الفوري' : 'Live Camera & QR Scanner'}</span>
        </h3>

        <button
          type="button"
          onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          title={isAr ? 'تبديل الكاميرا' : 'Switch Camera'}
        >
          <SwitchCamera size={18} />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="max-w-md mx-auto w-full px-4 pt-4">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('photo');
              setScannedResult(null);
            }}
            className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              mode === 'photo'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Camera size={15} />
            <span>{isAr ? 'تصوير وإرسال' : 'Photo Snap'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('qr');
              setCapturedImage(null);
              setCapturedBlob(null);
            }}
            className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              mode === 'qr'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <QrCode size={15} />
            <span>{isAr ? 'ماسح QR للربط' : 'Live QR Scanner'}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 max-w-md mx-auto w-full p-4 flex flex-col items-center justify-center text-center gap-4">
        <input
          type="file"
          accept="image/*"
          // @ts-ignore
          capture="environment"
          ref={fileInputRef}
          onChange={handleFallbackInputCapture}
          className="hidden"
        />

        {capturedImage && mode === 'photo' ? (
          <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xl space-y-3">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-black">
              <img src={capturedImage} alt="captured" className="w-full h-full object-contain" />
            </div>
            <div className="text-xs font-bold flex items-center justify-between px-1">
              <span className="truncate">{capturedName}</span>
              <span className="font-mono text-cyan-600 dark:text-cyan-400 tabular-nums">
                {capturedBlob ? formatBytes(capturedBlob.size) : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSend}
                type="button"
                className="flex-1 min-h-[48px] py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Send size={15} />
                <span>{isAr ? 'إرسال فوري للرادار' : 'Send to Radar'}</span>
              </button>
              <button
                onClick={() => {
                  setCapturedImage(null);
                  setCapturedBlob(null);
                }}
                type="button"
                className="min-h-[48px] min-w-[48px] p-3 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                title={isAr ? 'إعادة التقاط' : 'Retake'}
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xl space-y-4">
            {/* Live Camera Preview Frame */}
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover ${cameraStatus === 'live' ? 'block' : 'hidden'}`}
              />

              {mode === 'qr' && cameraStatus === 'live' && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-44 h-44 border-2 border-cyan-400 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                </div>
              )}

              {cameraStatus !== 'live' && (
                <div className="p-6 flex flex-col items-center gap-2 text-slate-300">
                  {cameraStatus === 'starting' ? (
                    <>
                      <RefreshCw size={28} className="animate-spin text-cyan-400" />
                      <span className="text-xs font-semibold">
                        {isAr ? 'جاري فتح عدسة الكاميرا...' : 'Starting camera stream...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={28} className="text-amber-400" />
                      <p className="text-xs leading-relaxed max-w-xs">{cameraError}</p>
                    </>
                  )}
                </div>
              )}
            </div>

            {scannedResult && (
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 text-right">
                <CheckCircle2 size={16} className="shrink-0" />
                <span className="truncate font-mono">{scannedResult}</span>
              </div>
            )}

            {mode === 'photo' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={cameraStatus !== 'live'}
                  onClick={handleSnapLiveFrame}
                  className="min-h-[48px] py-3 px-4 rounded-2xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg"
                >
                  <Camera size={16} />
                  <span>{isAr ? 'التقاط صورة حية' : 'Snap Live Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[48px] py-3 px-4 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs flex items-center justify-center gap-2"
                >
                  <Upload size={16} />
                  <span>{isAr ? 'كاميرا النظام / اختيار صورة' : 'System Camera / File'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 text-right">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
                  {isAr
                    ? 'أو الصق رابط الغرفة / رمز PIN (6 أرقام) للاتصال المباشر:'
                    : 'Or enter room link / 6-digit PIN to pair:'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={manualQrInput}
                    onChange={(e) => setManualQrInput(e.target.value)}
                    placeholder="781942 أو رابط ?room=..."
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => parseAndDispatchQr(manualQrInput)}
                    disabled={!manualQrInput.trim()}
                    className="min-h-[44px] px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white font-bold text-xs"
                  >
                    {isAr ? 'ربط' : 'Connect'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
