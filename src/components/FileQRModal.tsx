import React, { useState, useEffect } from 'react';
import { X, QrCode, Copy, Check, Download, Loader2 } from 'lucide-react';
import { SharedFile } from '../types';
import { QrCanvas } from './QrCanvas';
import { uploadSharedFileToServer, triggerFileDownload } from '../utils/fileHelpers';
import { shareService } from '../services/shareService';
import { soundEffects } from '../utils/audio';

interface FileQRModalProps {
  files: SharedFile[];
  onClose: () => void;
  lang: 'ar' | 'en';
  onFileUploaded?: (localId: string, serverFileId: string) => void;
}

export const FileQRModal: React.FC<FileQRModalProps> = ({
  files,
  onClose,
  lang,
  onFileUploaded,
}) => {
  const isAr = lang === 'ar';
  const [copied, setCopied] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [downloadPath, setDownloadPath] = useState<string>('');
  const primaryFile = files[0];

  useEffect(() => {
    let active = true;
    if (!primaryFile) return;

    const prepareShareLink = async () => {
      if (primaryFile.serverFileId) {
        setDownloadPath(shareService.getDownloadUrl(primaryFile.serverFileId));
        return;
      }
      setIsPreparing(true);
      const uploaded = await uploadSharedFileToServer(primaryFile, 'QR Beam');
      if (!active) return;
      if (uploaded) {
        setDownloadPath(uploaded.downloadUrl);
        onFileUploaded?.(primaryFile.id, uploaded.fileId);
      } else {
        setDownloadPath(primaryFile.url && !primaryFile.url.startsWith('blob:') ? primaryFile.url : '/api/share/files');
      }
      setIsPreparing(false);
    };

    prepareShareLink();
    return () => {
      active = false;
    };
  }, [primaryFile]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const fileUrl = downloadPath.startsWith('http') ? downloadPath : `${origin}${downloadPath}`;

  const handleCopy = () => {
    if (!fileUrl) return;
    navigator.clipboard.writeText(fileUrl);
    soundEffects.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-slate-100 text-center">
        {/* Header */}
        <div className="flex items-center justify-between text-right">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {isAr ? 'مشاركة عبر رمز الاستجابة السريعة' : 'QR Code File Beam'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr ? 'مسح مباشر بالكاميرا للتنزيل الفوري' : 'Direct camera scan for instant download'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected file summary */}
        <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 flex items-center justify-between text-xs text-right">
          <div className="min-w-0 flex-1">
            <span className="font-bold text-white block truncate">{primaryFile?.name || 'حزمة ملفات'}</span>
            <span className="text-slate-400 text-[10px] font-mono">
              {primaryFile?.sizeFormatted || '15 MB'} • {files.length > 1 ? `${files.length} ملفات` : primaryFile?.extension}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-mono font-bold shrink-0">
            {isPreparing ? (isAr ? 'جاري التجهيز...' : 'Preparing...') : 'QR Ready'}
          </span>
        </div>

        {/* Real Canvas QR Code */}
        <div className="p-5 bg-white rounded-3xl mx-auto shadow-inner flex flex-col items-center gap-2 min-h-[220px] justify-center">
          {isPreparing || !fileUrl ? (
            <div className="flex flex-col items-center gap-2 text-slate-600">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
              <span className="text-xs font-bold">{isAr ? 'جاري تجهيز رابط التنزيل الفعلي...' : 'Generating real download link...'}</span>
            </div>
          ) : (
            <QrCanvas value={fileUrl} size={184} darkColor="#0f172a" lightColor="#ffffff" />
          )}
          <span className="text-[11px] font-mono text-slate-800 font-bold">
            {isAr ? 'وجّه كاميرا الهاتف نحو الرمز للمسح' : 'Point camera to scan & download'}
          </span>
        </div>

        {/* Copy Link */}
        <div className="space-y-1.5 text-right">
          <label className="text-xs text-slate-400 font-medium">
            {isAr ? 'أو انسخ رابط التنزيل المباشر:' : 'Direct Download URL:'}
          </label>
          <div className="flex items-center gap-2 p-2 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs">
            <span className="flex-1 text-emerald-400 font-bold select-all overflow-x-auto whitespace-nowrap text-left px-2">
              {fileUrl || '...'}
            </span>
            <button
              onClick={handleCopy}
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-800 hover:bg-emerald-900 transition-colors shrink-0"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {primaryFile && (
            <button
              onClick={() => triggerFileDownload(primaryFile)}
              type="button"
              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-bold text-white transition-colors flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{isAr ? 'تنزيل مباشر' : 'Download'}</span>
            </button>
          )}
          <button
            onClick={onClose}
            type="button"
            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-white transition-colors"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
