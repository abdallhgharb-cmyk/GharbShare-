import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import {
  X,
  FileText,
  Download,
  FileCheck2,
  ZoomIn,
  ZoomOut,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { SharedFile } from '../types';
import { soundEffects } from '../utils/audio';

interface DocumentReaderModalProps {
  file: SharedFile | null;
  onClose: () => void;
  onConvertToPdf?: (file: SharedFile) => void;
  onAnalyzeWithAi?: (file: SharedFile) => void;
  lang: 'ar' | 'en';
}

export const DocumentReaderModal: React.FC<DocumentReaderModalProps> = ({
  file,
  onClose,
  onConvertToPdf,
  onAnalyzeWithAi,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [fontSize, setFontSize] = useState(14);
  const [textContent, setTextContent] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isPdfUrl = Boolean(
    file?.url &&
      (file.extension.toUpperCase() === 'PDF' || file.url.startsWith('blob:') || file.url.startsWith('/api/share/download/'))
  );

  useEffect(() => {
    if (!file) return;
    if (file.content) {
      setTextContent(file.content);
      return;
    }
    if (file.url && ['TXT', 'MD', 'JSON', 'CSV', 'LOG'].includes(file.extension.toUpperCase())) {
      fetch(file.url)
        .then((r) => r.text())
        .then((txt) => setTextContent(txt))
        .catch(() => setTextContent(''));
    } else {
      setTextContent(
        isAr
          ? `اسم المستند: ${file.name}\nالحجم: ${file.sizeFormatted}\nالصيغة: ${file.extension}\nتاريخ الإضافة: ${file.date}\n\nهذا المستند جاهز للقراءة، التحويل إلى PDF، والمشاركة الفورية عبر شبكة غارب شار المحلية.`
          : `Document: ${file.name}\nSize: ${file.sizeFormatted}\nFormat: ${file.extension}\nDate: ${file.date}\n\nReady for reading, PDF export, and local network sharing.`
      );
    }
  }, [file, isAr]);

  if (!file) return null;

  const handleCopyText = () => {
    if (!textContent) return;
    navigator.clipboard.writeText(textContent);
    soundEffects.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    soundEffects.playClick();
    if (file.url && (file.url.startsWith('blob:') || file.url.startsWith('/api/'))) {
      const a = document.createElement('a');
      a.href = file.url;
      a.download = file.name;
      a.click();
      return;
    }

    if (file.extension.toUpperCase() === 'PDF') {
      const doc = new jsPDF();
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1100;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px sans-serif';
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillText(file.name, 850, 70);
        ctx.font = '18px sans-serif';
        const lines = (textContent || '').split('\n');
        let y = 130;
        for (const line of lines) {
          if (y > 1040) break;
          ctx.fillText(line, 850, y);
          y += 32;
        }
        const imgData = canvas.toDataURL('image/jpeg', 0.92);
        doc.addImage(imgData, 'JPEG', 10, 10, 190, 232);
        doc.save(file.name.endsWith('.pdf') ? file.name : `${file.name}.pdf`);
      }
      return;
    }

    const blob = new Blob([textContent || file.name], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-3xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-950/90 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm md:text-base font-bold text-white truncate">{file.name}</h3>
              <p className="text-[11px] text-slate-400 font-mono">
                {file.extension} • {file.sizeFormatted} • {file.date}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            title={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between flex-wrap gap-2 px-5 py-2.5 bg-slate-950/50 border-b border-slate-800/80 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFontSize((s) => Math.max(11, s - 2))}
              type="button"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              title={isAr ? 'تصغير الخط' : 'Zoom out'}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono text-slate-400">{fontSize}px</span>
            <button
              onClick={() => setFontSize((s) => Math.min(24, s + 2))}
              type="button"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              title={isAr ? 'تكبير الخط' : 'Zoom in'}
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            {textContent && (
              <button
                onClick={handleCopyText}
                type="button"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 mr-1"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ النص' : 'Copy')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onAnalyzeWithAi && (
              <button
                onClick={() => onAnalyzeWithAi(file)}
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 font-bold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحليل ذكي' : 'AI Analyze'}</span>
              </button>
            )}

            {onConvertToPdf && (
              <button
                onClick={() => onConvertToPdf(file)}
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحويل PDF' : 'To PDF'}</span>
              </button>
            )}

            <button
              onClick={handleDownload}
              type="button"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تنزيل' : 'Download'}</span>
            </button>
          </div>
        </div>

        {/* Document Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-slate-950/60">
          {isPdfUrl && file.url && !file.content ? (
            <iframe
              src={file.url}
              title={file.name}
              className="w-full h-[55vh] rounded-2xl border border-slate-800 bg-white"
            />
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-inner min-h-[300px]">
              <pre
                style={{ fontSize: `${fontSize}px` }}
                className="whitespace-pre-wrap font-sans leading-relaxed text-slate-200 text-right"
              >
                {textContent}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
