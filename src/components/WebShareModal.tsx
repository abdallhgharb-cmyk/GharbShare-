import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Copy,
  Check,
  Globe,
  Upload,
  Download,
  RefreshCw,
  FileCheck,
} from 'lucide-react';
import { QrCanvas } from './QrCanvas';
import { shareService, ServerSharedFile } from '../services/shareService';
import { formatBytes } from '../utils/format';
import { soundEffects } from '../utils/audio';

interface WebShareModalProps {
  onClose: () => void;
  lang: 'ar' | 'en';
  localIp?: string;
  onServerFilesUpdated?: () => void;
}

export const WebShareModal: React.FC<WebShareModalProps> = ({
  onClose,
  lang,
  localIp,
  onServerFilesUpdated,
}) => {
  const isAr = lang === 'ar';
  const [copied, setCopied] = useState(false);
  const [serverFiles, setServerFiles] = useState<ServerSharedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const webUrl = typeof window !== 'undefined' ? window.location.origin : `http://${localIp || 'localhost'}:3000`;
  const lanUrl = localIp ? `http://${localIp}:${typeof window !== 'undefined' && window.location.port ? window.location.port : '3000'}` : webUrl;

  const fetchFiles = async () => {
    try {
      const files = await shareService.listSharedFiles();
      setServerFiles(files);
    } catch (err) {
      console.error('Failed to fetch WebShare files:', err);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const handleCopy = (urlToCopy: string) => {
    navigator.clipboard.writeText(urlToCopy);
    soundEffects.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected || selected.length === 0) return;
    setUploading(true);
    setUploadProgress(0);
    setStatusMsg(null);

    try {
      const fileArr = Array.from(selected);
      for (let i = 0; i < fileArr.length; i++) {
        const f = fileArr[i];
        await shareService.uploadRawFile(f, f.name, 'WebShare Portal', (pct) => {
          const overall = Math.round(((i + pct / 100) / fileArr.length) * 100);
          setUploadProgress(overall);
        });
      }
      soundEffects.playConnected();
      setStatusMsg(isAr ? 'تم رفع الملفات إلى خادم WebShare بنجاح!' : 'Files uploaded to WebShare server!');
      await fetchFiles();
      onServerFilesUpdated?.();
    } catch (err) {
      console.error(err);
      setStatusMsg(isAr ? 'تعذر رفع بعض الملفات' : 'Failed to upload files');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-slate-100 text-center">
        <div className="flex items-center justify-between text-right">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center font-bold">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {isAr ? 'مشاركة عبر متصفح الويب (WebShare HTTP)' : 'Web Browser Sharing (HTTP)'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr ? 'افتح ونزل الملفات من أي هاتف أو كمبيوتر بدون تثبيت تطبيق' : 'Open & download files on any phone or PC without an app'}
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

        {/* Real QR Code Container */}
        <div className="p-4 bg-white rounded-2xl mx-auto shadow-inner flex flex-col items-center gap-2">
          <QrCanvas value={webUrl} size={176} darkColor="#0f172a" lightColor="#ffffff" />
          <span className="text-[11px] font-mono text-slate-800 font-bold">
            {isAr ? 'امسح بالكاميرا للاتصال الفوري' : 'Scan with camera to connect'}
          </span>
        </div>

        {/* URL Box & Copy */}
        <div className="space-y-2 text-right">
          <label className="text-xs text-slate-400 font-medium">
            {isAr ? 'رابط الخادم المباشر:' : 'Direct Server URL:'}
          </label>
          <div className="flex items-center gap-2 p-2 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs">
            <span className="flex-1 text-cyan-300 font-bold select-all overflow-x-auto whitespace-nowrap text-left px-2">
              {webUrl}
            </span>
            <button
              onClick={() => handleCopy(webUrl)}
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950 text-cyan-300 border border-cyan-800 hover:bg-cyan-900 transition-colors shrink-0"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
            </button>
          </div>
          {lanUrl !== webUrl && (
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between px-1">
              <span>{isAr ? 'عنوان الشبكة المحلية (LAN):' : 'LAN IP:'}</span>
              <span className="text-emerald-400">{lanUrl}</span>
            </div>
          )}
        </div>

        {/* Upload directly to WebShare server */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 text-right space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {isAr ? `الملفات المنشورة على الخادم (${serverFiles.length})` : `Published Files (${serverFiles.length})`}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchFiles}
                type="button"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title={isAr ? 'تحديث' : 'Refresh'}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploading
                    ? (isAr ? `جاري الرفع ${uploadProgress}%` : `Uploading ${uploadProgress}%`)
                    : (isAr ? 'رفع ملف' : 'Upload')}
                </span>
              </button>
              <input ref={fileInputRef} type="file" multiple onChange={handleUpload} className="hidden" />
            </div>
          </div>

          {uploading && (
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
              <FileCheck className="w-3.5 h-3.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          {serverFiles.length > 0 ? (
            <div className="max-h-36 overflow-y-auto space-y-1.5">
              {serverFiles.map((sf) => (
                <div
                  key={sf.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                >
                  <div className="min-w-0 flex-1 text-right">
                    <div className="font-bold text-white truncate">{sf.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {formatBytes(sf.size)} • {sf.downloadCount} {isAr ? 'تنزيل' : 'downloads'}
                    </div>
                  </div>
                  <a
                    href={sf.downloadUrl}
                    download={sf.name}
                    className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 shrink-0 mr-2"
                    title={isAr ? 'تنزيل' : 'Download'}
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 text-center py-2">
              {isAr ? 'لا توجد ملفات مرفوعة حالياً على بوابة الويب. اضغط "رفع ملف" لنشر أي ملف.' : 'No files published yet. Click Upload to publish.'}
            </p>
          )}
        </div>

        <button
          onClick={onClose}
          type="button"
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-white transition-colors"
        >
          {isAr ? 'إغلاق' : 'Close'}
        </button>
      </div>
    </div>
  );
};
