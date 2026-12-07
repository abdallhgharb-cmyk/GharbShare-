import React, { useState, useMemo } from 'react';
import {
  History,
  ArrowUpRight,
  ArrowDownLeft,
  Search,
  Trash2,
  Download,
  Eye,
  Clock,
  FileCheck,
  PauseCircle,
  XCircle,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Package,
  Files,
  Sparkles,
  Loader2,
  ArrowDownUp,
  CalendarClock,
  X,
} from 'lucide-react';
import { TransferRecord, FileCategory } from '../types';
import { formatBytes, formatDateTime } from '../utils/format';
import { soundEffects } from '../utils/audio';
import { shareService } from '../services/shareService';

interface HistoryViewProps {
  historyRecords: TransferRecord[];
  onClearHistory: () => void;
  onDeleteRecord: (id: string) => void;
  onPreviewFile: (record: TransferRecord) => void;
  onDownloadFile: (record: TransferRecord) => void;
  lang?: 'ar' | 'en';
}

const CATEGORY_AR_TERMS: Record<string, string[]> = {
  photos: ['صورة', 'صور', 'photo', 'image', 'jpg', 'png'],
  videos: ['فيديو', 'مقطع', 'فيلم', 'video', 'mp4', 'mkv'],
  video: ['فيديو', 'مقطع', 'فيلم', 'video', 'mp4', 'mkv'],
  music: ['موسيقى', 'صوت', 'أغنية', 'قرآن', 'audio', 'mp3'],
  audio: ['موسيقى', 'صوت', 'أغنية', 'قرآن', 'audio', 'mp3'],
  docs: ['مستند', 'وثيقة', 'كتاب', 'pdf', 'doc', 'txt'],
  apps: ['تطبيق', 'برنامج', 'apk', 'app'],
  archives: ['أرشيف', 'مضغوط', 'zip', 'rar'],
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  historyRecords,
  onClearHistory,
  onDeleteRecord,
  onPreviewFile,
  onDownloadFile,
  lang = 'ar',
}) => {
  const isAr = lang === 'ar';
  const [filterTab, setFilterTab] = useState<'all' | 'sent' | 'received'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmingClear, setConfirmingClear] = useState(false);

  // AI Semantic Search state
  const [isAiSearching, setIsAiSearching] = useState(false);
  const [aiMatchedIds, setAiMatchedIds] = useState<string[] | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiUsedFallback, setAiUsedFallback] = useState(false);

  const handleRunAiSearch = async (customQuery?: string) => {
    const q = (customQuery ?? searchQuery).trim();
    if (customQuery !== undefined) {
      setSearchQuery(customQuery);
    }
    if (!q) {
      setAiMatchedIds(null);
      setAiSummary(null);
      return;
    }

    soundEffects.playClick();
    setIsAiSearching(true);
    try {
      const compactRecords = historyRecords.map((r) => ({
        id: r.id,
        fileName: r.fileName,
        fileSize: r.fileSize,
        fileType: r.fileType,
        category: r.category,
        direction: r.direction,
        peerName: r.peerName,
        timestamp: r.timestamp,
      }));
      const result = await shareService.searchHistoryWithAi(q, compactRecords);
      setAiMatchedIds(Array.isArray(result.matchedIds) ? result.matchedIds : []);
      setAiSummary(isAr ? result.summaryAr : result.summaryEn);
      setAiUsedFallback(Boolean(result.isFallback));
    } catch {
      setAiMatchedIds(null);
      setAiSummary(
        isAr
          ? 'تعذر الوصول لمحرك الذكاء الاصطناعي حالياً، يتم عرض المطابقة الفورية.'
          : 'AI engine unreachable; displaying instant local matches.'
      );
      setAiUsedFallback(true);
    } finally {
      setIsAiSearching(false);
    }
  };

  const clearAiSearchFilter = () => {
    setAiMatchedIds(null);
    setAiSummary(null);
    setAiUsedFallback(false);
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = historyRecords.filter((rec) => {
      const matchesTab =
        filterTab === 'all' ||
        (filterTab === 'sent' && rec.direction === 'sent') ||
        (filterTab === 'received' && rec.direction === 'received');

      if (!matchesTab) return false;

      if (aiMatchedIds !== null) {
        return aiMatchedIds.includes(rec.id);
      }

      if (!q) return true;

      const extFromName = (rec.fileName.split('.').pop() || '').toLowerCase();
      const catKeywords = CATEGORY_AR_TERMS[rec.category] || [];

      return (
        rec.fileName.toLowerCase().includes(q) ||
        rec.fileType.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        rec.peerName.toLowerCase().includes(q) ||
        extFromName.includes(q) ||
        catKeywords.some((kw) => kw.includes(q) || q.includes(kw))
      );
    });

    return [...filtered].sort((a, b) =>
      sortOrder === 'newest' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp
    );
  }, [historyRecords, filterTab, searchQuery, aiMatchedIds, sortOrder]);

  const sentCount = historyRecords.filter((r) => r.direction === 'sent').length;
  const receivedCount = historyRecords.filter((r) => r.direction === 'received').length;

  const getFileCategoryIcon = (category: FileCategory) => {
    switch (category) {
      case 'photos':
        return <ImageIcon size={18} className="text-emerald-400" />;
      case 'videos':
      case 'video':
        return <Video size={18} className="text-purple-400" />;
      case 'music':
      case 'audio':
        return <Music size={18} className="text-pink-400" />;
      case 'docs':
        return <FileText size={18} className="text-blue-400" />;
      case 'apps':
        return <Package size={18} className="text-amber-400" />;
      default:
        return <Files size={18} className="text-teal-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <FileCheck size={11} /> {isAr ? 'مكتمل' : 'Done'}
          </span>
        );
      case 'paused':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <PauseCircle size={11} /> {isAr ? 'متوقف مؤقتاً' : 'Paused'}
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle size={11} /> {isAr ? 'ملغي' : 'Cancelled'}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
            {isAr ? 'قيد المعالجة' : 'Processing'}
          </span>
        );
    }
  };

  const quickAiSuggestions = isAr
    ? ['تطبيقات APK', 'ملفات PDF', 'الملفات المُرسلة', 'فيديو وصور']
    : ['APK apps', 'PDF docs', 'Sent files', 'Photos & Video'];

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-8">
      {/* Header and Clear Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <History size={24} className="text-emerald-400" />
            <span>{isAr ? 'سجل عمليات النقل والمشاركة' : 'Transfer History'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {isAr
              ? 'بحث فوري وذكي بالذكاء الاصطناعي مع توثيق تاريخ وساعة الإرسال والاستلام والفرز الزمني'
              : 'Instant + AI semantic search with exact transfer timestamps and chronological sorting'}
          </p>
        </div>

        {historyRecords.length > 0 &&
          (confirmingClear ? (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => {
                  onClearHistory();
                  setConfirmingClear(false);
                  clearAiSearchFilter();
                  soundEffects.playClick();
                }}
                type="button"
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all"
              >
                {isAr ? 'تأكيد مسح الكل' : 'Confirm Clear'}
              </button>
              <button
                onClick={() => setConfirmingClear(false)}
                type="button"
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmingClear(true)}
              type="button"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 text-xs font-bold transition-all self-start sm:self-auto"
            >
              <Trash2 size={14} />
              <span>{isAr ? 'مسح السجل' : 'Clear History'}</span>
            </button>
          ))}
      </div>

      {/* Quick Summary Stats */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Files size={14} className="text-emerald-400" />
            <span>{isAr ? 'إجمالي العمليات' : 'Total Transfers'}</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            {historyRecords.length}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <ArrowUpRight size={14} className="text-cyan-400" />
            <span>{isAr ? 'ملفات مُرسلة' : 'Sent'}</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-cyan-400">{sentCount}</div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <ArrowDownLeft size={14} className="text-emerald-400" />
            <span>{isAr ? 'ملفات مستلمة' : 'Received'}</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
            {receivedCount}
          </div>
        </div>
      </div>

      {/* AI-Powered Search Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 mb-4 space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRunAiSearch();
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (aiMatchedIds !== null) {
                  clearAiSearchFilter();
                }
              }}
              placeholder={
                isAr
                  ? 'ابحث بالاسم أو النوع أو الامتداد (مثال: APK، صور، PDF) أو اكتب وصفاً للبحث الذكي...'
                  : 'Search by file name, type, extension (e.g. APK, PDF), or describe what you want...'
              }
              className="w-full min-h-[42px] pl-9 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 placeholder-slate-500 text-xs focus:outline-none focus:border-purple-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  clearAiSearchFilter();
                }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                title={isAr ? 'مسح البحث' : 'Clear search'}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isAiSearching || !searchQuery.trim()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-purple-500/20 transition-all cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isAiSearching ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Sparkles size={15} />
            )}
            <span>{isAiSearching ? (isAr ? 'جاري التحليل...' : 'Searching...') : isAr ? 'بحث ذكي AI' : 'AI Search'}</span>
          </button>
        </form>

        {/* Quick AI Suggestions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] text-slate-500 font-bold flex items-center gap-1">
            <Sparkles size={11} className="text-purple-400" />
            <span>{isAr ? 'بحث سريع:' : 'Quick AI:'}</span>
          </span>
          {quickAiSuggestions.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleRunAiSearch(chip)}
              className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-slate-800 hover:bg-purple-500/20 text-slate-300 hover:text-purple-300 border border-slate-700 hover:border-purple-500/40 transition-colors cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* AI Result Banner */}
        {aiSummary && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-950/40 border border-purple-500/30 text-xs">
            <div className="flex items-center gap-2 text-purple-200 min-w-0">
              <Sparkles size={14} className="text-purple-400 shrink-0" />
              <span className="truncate">{aiSummary}</span>
              {aiUsedFallback && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                  {isAr ? 'محلي ذكي' : 'Local AI'}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={clearAiSearchFilter}
              className="text-[11px] font-bold text-purple-300 hover:text-white underline shrink-0"
            >
              {isAr ? 'إلغاء فلتر AI' : 'Clear AI'}
            </button>
          </div>
        )}
      </div>

      {/* Direction Tabs & Chronological Sort Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
        {/* Direction Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800 self-start overflow-x-auto max-w-full">
          <button
            onClick={() => setFilterTab('all')}
            type="button"
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterTab === 'all'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isAr ? `الكل (${historyRecords.length})` : `All (${historyRecords.length})`}
          </button>
          <button
            onClick={() => setFilterTab('sent')}
            type="button"
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterTab === 'sent'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowUpRight size={14} />
            <span>{isAr ? `المُرسلة (${sentCount})` : `Sent (${sentCount})`}</span>
          </button>
          <button
            onClick={() => setFilterTab('received')}
            type="button"
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterTab === 'received'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowDownLeft size={14} />
            <span>{isAr ? `المستلمة (${receivedCount})` : `Received (${receivedCount})`}</span>
          </button>
        </div>

        {/* Sort Order Buttons (Newest / Oldest) */}
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800 self-start sm:self-auto">
          <span className="text-[11px] text-slate-400 font-semibold px-2 flex items-center gap-1">
            <ArrowDownUp size={13} className="text-cyan-400" />
            <span>{isAr ? 'الفرز:' : 'Sort:'}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setSortOrder('newest');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              sortOrder === 'newest'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isAr ? 'الأحدث أولاً' : 'Newest'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setSortOrder('oldest');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              sortOrder === 'oldest'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isAr ? 'الأقدم أولاً' : 'Oldest'}
          </button>
        </div>
      </div>

      {/* History List */}
      <div className="space-y-2.5">
        {filteredAndSorted.map((record) => {
          const isSent = record.direction === 'sent';
          const formattedTimestamp = formatDateTime(record.timestamp, lang);

          return (
            <div
              key={record.id}
              className="group flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all shadow-sm"
            >
              {/* Details: Icon, Name, Type, Peer, Exact Date & Time */}
              <div className="flex items-start sm:items-center gap-3 overflow-hidden">
                <div className="relative flex items-center justify-center w-11 h-11 rounded-xl bg-slate-800 text-slate-300 shrink-0 mt-0.5 sm:mt-0">
                  {getFileCategoryIcon(record.category)}
                  <span
                    className={`absolute -bottom-1 -right-1 p-0.5 rounded-full border-2 border-slate-900 ${
                      isSent ? 'bg-cyan-500 text-slate-950' : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {isSent ? <ArrowUpRight size={10} /> : <ArrowDownLeft size={10} />}
                  </span>
                </div>

                <div className="overflow-hidden space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-white truncate max-w-[220px] sm:max-w-md">
                      {record.fileName}
                    </h4>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">
                      {record.fileType}
                    </span>
                    {getStatusBadge(record.status)}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400 flex-wrap">
                    <span className="font-mono tabular-nums text-slate-300">
                      {formatBytes(record.fileSize)}
                    </span>
                    <span>•</span>
                    <span className="text-slate-300">
                      {isSent
                        ? isAr
                          ? `مُرسل إلى: ${record.peerName}`
                          : `Sent to: ${record.peerName}`
                        : isAr
                        ? `مستلم من: ${record.peerName}`
                        : `Received from: ${record.peerName}`}
                    </span>
                  </div>

                  {/* Exact Calendar Date & Hour/Minute Badge */}
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300/90 bg-slate-950/70 border border-slate-800 px-2.5 py-1 rounded-lg">
                    <CalendarClock size={12} className="text-cyan-400 shrink-0" />
                    <span className="text-slate-400">
                      {isSent
                        ? isAr
                          ? 'تاريخ وساعة الإرسال:'
                          : 'Sent at:'
                        : isAr
                        ? 'تاريخ وساعة الاستلام:'
                        : 'Received at:'}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-white">
                      {formattedTimestamp}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Action Buttons */}
              <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                <button
                  onClick={() => onPreviewFile(record)}
                  type="button"
                  title={isAr ? 'معاينة / فتح الملف' : 'Preview file'}
                  className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                >
                  <Eye size={15} />
                </button>

                <button
                  onClick={() => onDownloadFile(record)}
                  type="button"
                  title={isAr ? 'تحميل / حفظ الملف' : 'Download file'}
                  className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  <Download size={15} />
                </button>

                <button
                  onClick={() => onDeleteRecord(record.id)}
                  type="button"
                  title={isAr ? 'حذف من السجل' : 'Delete record'}
                  className="p-2.5 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-500 hover:text-rose-400 transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}

        {filteredAndSorted.length === 0 && (
          <div className="py-14 text-center text-slate-500 border border-dashed border-slate-800 rounded-3xl p-6">
            <Clock size={36} className="mx-auto mb-2 opacity-30 text-slate-400" />
            <p className="text-sm font-bold text-slate-300">
              {isAr ? 'لا توجد عمليات مطابقة في السجل' : 'No matching records found'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {isAr
                ? 'جرب تغيير عبارة البحث أو التبويب المحدد، وستظهر جميع الملفات المرسلة والمستلمة هنا'
                : 'Try adjusting your search query or filter tab'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
