import React, { useState, useEffect, useRef } from 'react';
import { jsPDF } from 'jspdf';
import {
  FileCheck2,
  ArrowRight,
  Upload,
  Download,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  GripVertical,
  Share2,
  Copy,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { SharedFile, TransferFile } from '../types';
import { soundEffects } from '../utils/audio';
import { formatBytes } from '../utils/format';
import { shareService } from '../services/shareService';

interface PdfConverterModalProps {
  onClose: () => void;
  targetFile?: TransferFile | null;
  lang?: 'ar' | 'en';
  onPdfCreated?: (sharedFile: SharedFile, publishedOnServer: boolean) => void;
}

interface PdfPageItem {
  id: string;
  kind: 'image' | 'text';
  name: string;
  size: number;
  previewUrl?: string;
  textContent?: string;
}

type PageSizeOption = 'a4' | 'letter';
type OrientationOption = 'p' | 'l';

const TEXT_EXTENSIONS = new Set(['TXT', 'MD', 'CSV', 'JSON', 'LOG', 'XML', 'YAML', 'YML']);
const IMAGE_EXTENSIONS = new Set(['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'BMP', 'SVG']);

export const PdfConverterModal: React.FC<PdfConverterModalProps> = ({
  onClose,
  targetFile,
  lang = 'ar',
  onPdfCreated,
}) => {
  const isAr = lang === 'ar';
  const [items, setItems] = useState<PdfPageItem[]>([]);
  const [pdfTitle, setPdfTitle] = useState(
    targetFile?.name ? targetFile.name.replace(/\.[^/.]+$/, '') : 'GharbShare_Document'
  );
  const [pageSize, setPageSize] = useState<PageSizeOption>('a4');
  const [orientation, setOrientation] = useState<OrientationOption>('p');
  const [includeHeader, setIncludeHeader] = useState<boolean>(true);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [dragItemIndex, setDragItemIndex] = useState<number | null>(null);

  // Text note composer state
  const [showTextComposer, setShowTextComposer] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  // Generation & Express Upload state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedBlob, setGeneratedBlob] = useState<{ blob: Blob; fileName: string } | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState(0);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [notice, setNotice] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preload targetFile if opened directly from a file card or document reader
  useEffect(() => {
    if (!targetFile) return;
    let active = true;

    const loadInitial = async () => {
      const ext = (targetFile.name.split('.').pop() || targetFile.type || '').toUpperCase();
      if (targetFile.previewUrl || IMAGE_EXTENSIONS.has(ext) || targetFile.category === 'photos') {
        const src = targetFile.previewUrl || targetFile.url;
        if (src) {
          setItems([
            {
              id: `init-${Date.now()}`,
              kind: 'image',
              name: targetFile.name,
              size: targetFile.size || 0,
              previewUrl: src,
            },
          ]);
        }
      } else if (TEXT_EXTENSIONS.has(ext) || targetFile.category === 'docs') {
        let text = '';
        if (targetFile.url && (targetFile.url.startsWith('blob:') || targetFile.url.startsWith('/api/'))) {
          try {
            const resp = await fetch(targetFile.url);
            if (resp.ok) text = await resp.text();
          } catch {
            // Fall back to summary
          }
        }
        if (!text) {
          text = `${targetFile.name}\n\n${
            isAr
              ? 'مستند جاهز للتحويل والتجميع في ملف PDF موحد عبر غارب شار.'
              : 'Document prepared for unified PDF conversion via Gharb Share.'
          }`;
        }
        if (active) {
          setItems([
            {
              id: `init-${Date.now()}`,
              kind: 'text',
              name: targetFile.name,
              size: targetFile.size || new Blob([text]).size,
              textContent: text,
            },
          ]);
        }
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, [targetFile, isAr]);

  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed to read image'));
      reader.readAsDataURL(file);
    });
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const added: PdfPageItem[] = [];
    const rejectedNames: string[] = [];

    for (let i = 0; i < incoming.length; i++) {
      const file = incoming[i];
      const ext = (file.name.split('.').pop() || '').toUpperCase();
      const isImage = file.type.startsWith('image/') || IMAGE_EXTENSIONS.has(ext);
      const isText =
        file.type.startsWith('text/') ||
        file.type === 'application/json' ||
        TEXT_EXTENSIONS.has(ext);

      if (isImage) {
        try {
          const dataUrl = await readFileAsDataUrl(file);
          added.push({
            id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'image',
            name: file.name,
            size: file.size,
            previewUrl: dataUrl,
          });
        } catch {
          rejectedNames.push(file.name);
        }
      } else if (isText) {
        try {
          const textContent = await file.text();
          added.push({
            id: `txt-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'text',
            name: file.name,
            size: file.size,
            textContent,
          });
        } catch {
          rejectedNames.push(file.name);
        }
      } else {
        rejectedNames.push(file.name);
      }
    }

    if (added.length > 0) {
      setItems((prev) => {
        const next = [...prev, ...added];
        if (prev.length === 0 && added[0]?.name) {
          setPdfTitle(added[0].name.replace(/\.[^/.]+$/, ''));
        }
        return next;
      });
      setGeneratedBlob(null);
      setPublishedUrl(null);
      soundEffects.playClick();
    }

    if (rejectedNames.length > 0) {
      setNotice({
        type: 'error',
        text: isAr
          ? `صيغة غير مدعومة لـ: ${rejectedNames.join('، ')}. يُدعم الصور والمستندات النصية (TXT, MD, CSV, JSON).`
          : `Unsupported format: ${rejectedNames.join(', ')}. Supported: Images & TXT/MD/CSV/JSON documents.`,
      });
    } else if (added.length > 0) {
      setNotice({
        type: 'info',
        text: isAr
          ? `تمت إضافة ${added.length} عنصر إلى قائمة صفحات الـ PDF`
          : `Added ${added.length} item(s) to PDF queue`,
      });
    }
  };

  const handleAddTextPage = () => {
    const trimmedBody = noteBody.trim();
    if (!trimmedBody) return;
    const title = noteTitle.trim() || (isAr ? `مستند نصي ${items.length + 1}` : `Text Note ${items.length + 1}`);
    const newItem: PdfPageItem = {
      id: `note-${Date.now()}`,
      kind: 'text',
      name: `${title}.txt`,
      size: new Blob([trimmedBody]).size,
      textContent: trimmedBody,
    };
    setItems((prev) => [...prev, newItem]);
    setNoteTitle('');
    setNoteBody('');
    setShowTextComposer(false);
    setGeneratedBlob(null);
    setPublishedUrl(null);
    soundEffects.playClick();
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    soundEffects.playClick();
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setGeneratedBlob(null);
  };

  const removeItem = (id: string) => {
    soundEffects.playClick();
    setItems((prev) => prev.filter((item) => item.id !== id));
    setGeneratedBlob(null);
  };

  const handleDropReorder = (dropIndex: number) => {
    if (dragItemIndex === null || dragItemIndex === dropIndex) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragItemIndex, 1);
      next.splice(dropIndex, 0, moved);
      return next;
    });
    setDragItemIndex(null);
    setGeneratedBlob(null);
    soundEffects.playClick();
  };

  const loadImageWithDimensions = (
    src: string
  ): Promise<{ dataUrl: string; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const w = img.naturalWidth || 1000;
        const h = img.naturalHeight || 750;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas context unavailable'));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.92),
          width: w,
          height: h,
        });
      };
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });
  };

  // Paginate & render Unicode/Arabic RTL & English text onto crisp canvas slices
  const renderTextItemToCanvases = (
    item: PdfPageItem,
    pageW: number,
    pageH: number
  ): string[] => {
    const scale = 6; // High resolution (~150+ DPI equivalent in mm)
    const canvasW = Math.round(pageW * scale);
    const canvasH = Math.round(pageH * scale);
    const marginX = Math.round(14 * scale);
    const marginY = Math.round(16 * scale);
    const maxLineW = canvasW - marginX * 2;
    const lineHeight = Math.round(7.5 * scale);
    const bodyFontSize = Math.round(4.1 * scale);
    const headerFontSize = Math.round(4.6 * scale);

    const hasArabic = /[\u0600-\u06FF]/.test(item.textContent || item.name);

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (!mCtx) return [];
    mCtx.font = `${bodyFontSize}px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif`;

    // Wrap paragraphs into visual lines
    const rawParagraphs = (item.textContent || '').replace(/\r\n/g, '\n').split('\n');
    const wrappedLines: string[] = [];

    for (const para of rawParagraphs) {
      if (!para.trim()) {
        wrappedLines.push('');
        continue;
      }
      const words = para.split(/\s+/);
      let currentLine = '';
      for (const word of words) {
        const candidate = currentLine ? `${currentLine} ${word}` : word;
        if (mCtx.measureText(candidate).width <= maxLineW) {
          currentLine = candidate;
        } else {
          if (currentLine) wrappedLines.push(currentLine);
          // Break oversized token if longer than full line width
          if (mCtx.measureText(word).width > maxLineW) {
            let chunk = '';
            for (const ch of word) {
              if (mCtx.measureText(chunk + ch).width > maxLineW) {
                wrappedLines.push(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            currentLine = chunk;
          } else {
            currentLine = word;
          }
        }
      }
      if (currentLine) wrappedLines.push(currentLine);
    }

    if (wrappedLines.length === 0) {
      wrappedLines.push(item.name);
    }

    const pages: string[] = [];
    let lineIdx = 0;

    while (lineIdx < wrappedLines.length) {
      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);

      let cursorY = marginY;

      // Sub-header per text document slice
      ctx.direction = hasArabic ? 'rtl' : 'ltr';
      ctx.textAlign = hasArabic ? 'right' : 'left';
      const anchorX = hasArabic ? canvasW - marginX : marginX;

      ctx.fillStyle = '#0f172a';
      ctx.font = `bold ${headerFontSize}px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif`;
      ctx.fillText(item.name, anchorX, cursorY);
      cursorY += Math.round(3.5 * scale);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1, Math.round(0.35 * scale));
      ctx.beginPath();
      ctx.moveTo(marginX, cursorY);
      ctx.lineTo(canvasW - marginX, cursorY);
      ctx.stroke();
      cursorY += Math.round(8 * scale);

      ctx.fillStyle = '#1e293b';
      ctx.font = `${bodyFontSize}px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif`;

      while (lineIdx < wrappedLines.length && cursorY <= canvasH - marginY) {
        const line = wrappedLines[lineIdx];
        if (line) {
          ctx.fillText(line, anchorX, cursorY);
        }
        cursorY += lineHeight;
        lineIdx++;
      }

      pages.push(canvas.toDataURL('image/jpeg', 0.92));
    }

    return pages;
  };

  const buildPdfDocument = async (): Promise<{ blob: Blob; fileName: string }> => {
    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: pageSize,
    });

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 12;
    let isFirstPdfPage = true;

    const ensurePage = () => {
      if (!isFirstPdfPage) {
        doc.addPage(pageSize, orientation);
      }
      isFirstPdfPage = false;
    };

    // Optional Cover Header on page 1 if enabled or when queue has items
    if (includeHeader) {
      const headerW = pageW - margin * 2;
      const headerH = 24;
      const hCanvas = document.createElement('canvas');
      hCanvas.width = 1200;
      hCanvas.height = 170;
      const hCtx = hCanvas.getContext('2d');
      if (hCtx) {
        hCtx.fillStyle = '#f8fafc';
        hCtx.fillRect(0, 0, 1200, 170);
        hCtx.strokeStyle = '#e2e8f0';
        hCtx.lineWidth = 4;
        hCtx.strokeRect(2, 2, 1196, 166);
        hCtx.fillStyle = '#0f172a';
        hCtx.font = 'bold 34px "Cairo", "Segoe UI", sans-serif';
        hCtx.textAlign = 'center';
        hCtx.fillText(pdfTitle || 'Gharb Share Document', 600, 74);
        hCtx.fillStyle = '#475569';
        hCtx.font = '22px "Cairo", "Segoe UI", sans-serif';
        hCtx.fillText(
          `Gharb Share PDF Studio • ${items.length} ${isAr ? 'عناصر' : 'items'} • ${new Date().toLocaleDateString()}`,
          600,
          126
        );
        doc.addImage(hCanvas.toDataURL('image/jpeg', 0.95), 'JPEG', margin, margin, headerW, headerH);
      }
    }

    if (items.length === 0) {
      doc.setFontSize(12);
      doc.text(
        isAr
          ? 'Gharb Share PDF Container - Add images or text documents.'
          : 'Gharb Share PDF Container',
        margin,
        includeHeader ? 48 : 24
      );
    } else {
      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];

        if (item.kind === 'image' && item.previewUrl) {
          ensurePage();
          const topOffset = idx === 0 && includeHeader ? margin + 28 : margin;
          const availW = pageW - margin * 2;
          const availH = pageH - topOffset - margin;

          const { dataUrl, width, height } = await loadImageWithDimensions(item.previewUrl);
          const ratio = Math.min(availW / width, availH / height);
          const drawW = width * ratio;
          const drawH = height * ratio;
          const drawX = margin + (availW - drawW) / 2;
          const drawY = topOffset + (availH - drawH) / 2;

          doc.addImage(dataUrl, 'JPEG', drawX, drawY, drawW, drawH);
        } else if (item.kind === 'text') {
          const textSlices = renderTextItemToCanvases(item, pageW, pageH);
          for (let s = 0; s < textSlices.length; s++) {
            ensurePage();
            const topOffset = idx === 0 && s === 0 && includeHeader ? margin + 26 : 0;
            doc.addImage(
              textSlices[s],
              'JPEG',
              0,
              topOffset,
              pageW,
              pageH - topOffset
            );
          }
        }
      }
    }

    const safeName = (pdfTitle || 'GharbShare_Document')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '_');
    const fileName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
    const blob = doc.output('blob');
    return { blob, fileName };
  };

  const handleConvertAndDownload = async () => {
    setIsGenerating(true);
    setNotice(null);
    soundEffects.playClick();

    try {
      const { blob, fileName } = await buildPdfDocument();
      setGeneratedBlob({ blob, fileName });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();

      const createdFile: SharedFile = {
        id: `pdf-${Date.now()}`,
        name: fileName,
        size: blob.size,
        sizeFormatted: formatBytes(blob.size),
        category: 'docs',
        extension: 'PDF',
        date: isAr ? 'الآن' : 'Just now',
        url,
        iconType: 'doc',
        downloadCount: 0,
      };
      onPdfCreated?.(createdFile, false);

      soundEffects.playComplete();
      setNotice({
        type: 'success',
        text: isAr
          ? `تم إنشاء وتنزيل "${fileName}" (${formatBytes(blob.size)}) بنجاح!`
          : `Created & downloaded "${fileName}" (${formatBytes(blob.size)})!`,
      });
    } catch (err) {
      console.error('PDF export error:', err);
      setNotice({
        type: 'error',
        text: isAr ? 'حدث خطأ أثناء تجميع ملف الـ PDF، تأكد من سلامة الصور.' : 'Failed to generate PDF.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublishToServer = async () => {
    setIsPublishing(true);
    setPublishProgress(0);
    setNotice(null);
    soundEffects.playClick();

    try {
      const result = generatedBlob || (await buildPdfDocument());
      setGeneratedBlob(result);

      const uploaded = await shareService.uploadRawFile(
        result.blob,
        result.fileName,
        'PDF Studio',
        (pct) => setPublishProgress(pct)
      );

      const fullUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${uploaded.downloadUrl}`
          : uploaded.downloadUrl;
      setPublishedUrl(fullUrl);

      const createdFile: SharedFile = {
        id: `srv-${uploaded.id}`,
        serverFileId: uploaded.id,
        name: result.fileName,
        size: uploaded.size,
        sizeFormatted: formatBytes(uploaded.size),
        category: 'docs',
        extension: 'PDF',
        date: isAr ? 'منشور على الخادم' : 'Published on Server',
        url: uploaded.downloadUrl,
        iconType: 'doc',
        downloadCount: 0,
      };
      onPdfCreated?.(createdFile, true);

      soundEffects.playConnected();
      setNotice({
        type: 'success',
        text: isAr
          ? 'تم نشر ملف الـ PDF على خادم Express وأصبح متاحاً للمشاركة والتنزيل!'
          : 'PDF published to Express server and ready to share!',
      });
    } catch (err) {
      console.error('PDF publish error:', err);
      setNotice({
        type: 'error',
        text: isAr
          ? 'تعذر رفع الـ PDF إلى الخادم. تحقق من اتصال الخادم.'
          : 'Failed to publish PDF to server.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyPublishedUrl = () => {
    if (!publishedUrl) return;
    navigator.clipboard.writeText(publishedUrl);
    soundEffects.playClick();
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in overflow-y-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 lg:px-8 py-3 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-900"
          title={isAr ? 'رجوع' : 'Back'}
        >
          <ArrowRight size={22} />
        </button>

        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <FileCheck2 size={18} className="text-amber-400" />
          <span>{isAr ? 'استوديو محول PDF المتكامل' : 'Multi-File PDF Converter Studio'}</span>
        </h3>

        <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-amber-400">
          {items.length} {isAr ? 'صفحة/ملف' : 'items'}
        </span>
      </div>

      {/* Main Studio Body */}
      <div className="flex-1 max-w-5xl mx-auto w-full p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left / Primary Column: Drag & Drop + Page Reorder Queue */}
        <div className="lg:col-span-7 space-y-4">
          {/* Drag & Drop Dropzone */}
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDraggingOver(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDraggingOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDraggingOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDraggingOver(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                ingestFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-3xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
              isDraggingOver
                ? 'border-amber-400 bg-amber-500/15 scale-[1.01]'
                : 'border-slate-700 hover:border-amber-400/70 bg-slate-900/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.txt,.md,.csv,.json,.log,text/*"
              onChange={(e) => {
                if (e.target.files) ingestFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto mb-3">
              <Upload size={24} />
            </div>
            <h4 className="text-sm font-bold text-white">
              {isDraggingOver
                ? isAr
                  ? 'أفلت الملفات هنا لإضافتها فوراً!'
                  : 'Drop files here to add!'
                : isAr
                ? 'اسحب وأفلت الصور والمستندات النصية هنا، أو انقر للاختيار'
                : 'Drag & drop images or text docs here, or click to browse'}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {isAr
                ? 'يدعم دمج عدة صور (JPG, PNG, WebP) ومستندات نصية (TXT, MD, CSV, JSON) في ملف PDF واحد'
                : 'Combine multiple images (JPG, PNG, WebP) & text docs (TXT, MD, CSV, JSON) into one PDF'}
            </p>
          </div>

          {/* Quick Add Text Note Toggle */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowTextComposer(!showTextComposer)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/50 text-xs font-bold text-cyan-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus size={15} />
              <span>{isAr ? 'كتابة أو لصق نص كمستند جديد' : 'Add Custom Text Page'}</span>
            </button>

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setItems([]);
                  setGeneratedBlob(null);
                  setPublishedUrl(null);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-500/50 text-xs font-semibold text-rose-400 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trash2 size={14} />
                <span>{isAr ? 'مسح الكل' : 'Clear Queue'}</span>
              </button>
            )}
          </div>

          {/* Optional Custom Text Composer */}
          {showTextComposer && (
            <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-3 text-right animate-in fade-in">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder={isAr ? 'عنوان الصفحة النصية (اختياري)...' : 'Page title (optional)...'}
                className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
              <textarea
                rows={4}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder={
                  isAr
                    ? 'اكتب أو الصق المحتوى النصي هنا (يدعم العربية والإنجليزية)...'
                    : 'Type or paste document text here...'
                }
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500 leading-relaxed"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTextComposer(false)}
                  className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={!noteBody.trim()}
                  onClick={handleAddTextPage}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 text-xs font-bold"
                >
                  {isAr ? 'إدراج في القائمة' : 'Add Page'}
                </button>
              </div>
            </div>
          )}

          {/* Reorderable Pages Queue */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white">
                {isAr
                  ? `ترتيب الصفحات والمحتويات (${items.length})`
                  : `Page Order & Queue (${items.length})`}
              </span>
              <span className="text-[11px] text-slate-400">
                {isAr ? 'اسحب للترتيب أو استخدم الأسهم' : 'Drag or use arrows to reorder'}
              </span>
            </div>

            {items.length === 0 ? (
              <div className="py-10 text-center text-slate-500 text-xs">
                {isAr
                  ? 'القائمة فارغة حالياً — أضف صوراً أو ملفات نصية للبدء'
                  : 'Queue is empty — add images or text documents to begin'}
              </div>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragItemIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropReorder(idx);
                    }}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl border bg-slate-950/90 transition-colors ${
                      dragItemIndex === idx
                        ? 'border-amber-400 opacity-75'
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-slate-600 cursor-grab shrink-0 hidden sm:block">
                      <GripVertical size={16} />
                    </div>

                    <span className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>

                    {/* Thumbnail or Text Icon */}
                    {item.kind === 'image' && item.previewUrl ? (
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-black border border-slate-800 shrink-0">
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shrink-0">
                        <FileText size={18} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 text-right">
                      <div className="text-xs font-bold text-white truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          {item.kind === 'image' ? (
                            <ImageIcon size={10} className="text-amber-400" />
                          ) : (
                            <FileText size={10} className="text-cyan-400" />
                          )}
                          <span>{item.kind === 'image' ? (isAr ? 'صورة' : 'Image') : (isAr ? 'مستند نصي' : 'Text')}</span>
                        </span>
                        <span>•</span>
                        <span>{formatBytes(item.size)}</span>
                      </div>
                    </div>

                    {/* Touch-friendly reorder & delete buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30"
                        title={isAr ? 'نقل للأعلى' : 'Move Up'}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30"
                        title={isAr ? 'نقل للأسفل' : 'Move Down'}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-rose-950/40 border border-rose-900/50 text-rose-400 hover:bg-rose-900/50"
                        title={isAr ? 'حذف' : 'Remove'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Page Settings & Output Actions */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 text-right shadow-xl">
            <h4 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
              {isAr ? 'إعدادات الصفحة والإخراج' : 'Page Setup & Export Options'}
            </h4>

            {/* Output Title */}
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1.5">
                {isAr ? 'اسم ملف الـ PDF النهائي:' : 'Output PDF Filename:'}
              </label>
              <input
                type="text"
                value={pdfTitle}
                onChange={(e) => {
                  setPdfTitle(e.target.value);
                  setGeneratedBlob(null);
                }}
                className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Page Size Selector */}
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1.5">
                {isAr ? 'مقاس الورق:' : 'Paper Size:'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'a4' as PageSizeOption, label: 'A4 (210 × 297 mm)' },
                  { id: 'letter' as PageSizeOption, label: 'Letter (216 × 279 mm)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPageSize(opt.id);
                      setGeneratedBlob(null);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                      pageSize === opt.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Orientation Selector */}
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1.5">
                {isAr ? 'اتجاه الصفحة:' : 'Page Orientation:'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOrientation('p');
                    setGeneratedBlob(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    orientation === 'p'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {isAr ? 'عمودي (Portrait)' : 'Portrait'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrientation('l');
                    setGeneratedBlob(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    orientation === 'l'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {isAr ? 'أفقي (Landscape)' : 'Landscape'}
                </button>
              </div>
            </div>

            {/* Cover Header Toggle */}
            <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer">
              <span className="text-xs font-semibold text-slate-300">
                {isAr ? 'إدراج شريط العنوان والتاريخ في الصفحة الأولى' : 'Include title header on page 1'}
              </span>
              <input
                type="checkbox"
                checked={includeHeader}
                onChange={(e) => {
                  setIncludeHeader(e.target.checked);
                  setGeneratedBlob(null);
                }}
                className="w-4 h-4 accent-amber-500"
              />
            </label>

            {/* Status Notice */}
            {notice && (
              <div
                className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
                  notice.type === 'error'
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                    : notice.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300'
                }`}
              >
                {notice.type === 'error' ? (
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                )}
                <span>{notice.text}</span>
              </div>
            )}

            {/* Primary Export & Download Button */}
            <div className="space-y-2.5 pt-2">
              <button
                onClick={handleConvertAndDownload}
                disabled={isGenerating || isPublishing}
                type="button"
                className="w-full min-h-[48px] py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-[0.99] flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{isAr ? 'جاري تجميع صفحات PDF...' : 'Building PDF...'}</span>
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    <span>
                      {isAr
                        ? `تجميع وتنزيل PDF (${items.length || 1})`
                        : `Build & Download PDF (${items.length || 1})`}
                    </span>
                  </>
                )}
              </button>

              {/* Direct Express Publish Button */}
              <button
                onClick={handlePublishToServer}
                disabled={isGenerating || isPublishing}
                type="button"
                className="w-full min-h-[46px] py-2.5 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 border border-cyan-500/40 text-cyan-300 font-bold text-xs transition-all flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {isPublishing ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>
                      {isAr
                        ? `جاري النشر على الخادم (${publishProgress}%)...`
                        : `Publishing to server (${publishProgress}%)...`}
                    </span>
                  </>
                ) : (
                  <>
                    <Share2 size={15} />
                    <span>
                      {isAr ? 'إنشاء ونشر مباشرة على خادم Express' : 'Create & Publish to Express Server'}
                    </span>
                  </>
                )}
              </button>

              {isPublishing && (
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-150"
                    style={{ width: `${publishProgress}%` }}
                  />
                </div>
              )}

              {publishedUrl && (
                <div className="p-3 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-400">
                    {isAr ? 'رابط التنزيل المباشر عبر الشبكة:' : 'Direct Network Download Link:'}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-[11px] font-mono text-slate-300 truncate text-left">
                      {publishedUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPublishedUrl}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] font-bold flex items-center gap-1 shrink-0"
                    >
                      {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedLink ? (isAr ? 'تم' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
