import React, { useState } from 'react';
import {
  Sparkles,
  X,
  ShieldCheck,
  Zap,
  FileText,
  Lightbulb,
  CheckCircle,
  HelpCircle,
  Cpu
} from 'lucide-react';
import { TransferFile, AiAnalysisResult } from '../types';
import { formatBytes } from '../utils/format';
import { soundEffects } from '../utils/audio';
import { shareService } from '../services/shareService';

interface AiAssistantModalProps {
  selectedFiles: TransferFile[];
  onClose: () => void;
}

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  selectedFiles,
  onClose,
}) => {
  const [analyzingIndex, setAnalyzingIndex] = useState(0);
  const [results, setResults] = useState<Record<string, AiAnalysisResult>>({});
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'analysis' | 'troubleshoot'>('analysis');

  const currentFile = selectedFiles[analyzingIndex] || selectedFiles[0];

  const runAnalysis = async (file: TransferFile) => {
    if (!file) return;
    setLoading(true);
    soundEffects.playClick();

    try {
      const data = await shareService.analyzeFileWithAi({
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || file.category,
        snippetOrDescription: file.previewUrl ? 'User media preview available' : '',
      });

      setResults((prev) => ({
        ...prev,
        [file.id]: data,
      }));
      soundEffects.playConnected();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const currentResult = currentFile ? results[currentFile.id] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
      <div className="relative w-full max-w-xl bg-slate-900 border border-purple-500/30 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400">
              <Sparkles size={20} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>المساعد الذكي (Gharb AI)</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  Gemini AI
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                تحليل الملفات، فحص الأمان، وتقديم إرشادات تحسين سرعة النقل
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex items-center gap-2 my-4 bg-slate-950 p-1 rounded-2xl border border-slate-800">
          <button
            onClick={() => setActiveTab('analysis')}
            type="button"
            className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'analysis'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            تحليل الملفات المحددة
          </button>
          <button
            onClick={() => setActiveTab('troubleshoot')}
            type="button"
            className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'troubleshoot'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            تشخيص واستشارات السرعة
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {activeTab === 'analysis' ? (
            <>
              {selectedFiles.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <FileText size={36} className="mx-auto mb-2 opacity-40 text-purple-400" />
                  <p className="text-sm font-bold text-white">لم تقم بتحديد أي ملفات بعد</p>
                  <p className="text-xs text-slate-500 mt-1">
                    ارجع لشاشة اختيار الملفات وحدد ملفاً ثم اضغط "فحص ذكي"
                  </p>
                </div>
              ) : (
                <>
                  {/* Selected Files Chips */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {selectedFiles.map((file, idx) => (
                      <button
                        key={file.id}
                        onClick={() => setAnalyzingIndex(idx)}
                        type="button"
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                          analyzingIndex === idx
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/50'
                            : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        <span className="truncate max-w-[120px]">{file.name}</span>
                        <span className="text-[10px] text-slate-500">({formatBytes(file.size)})</span>
                      </button>
                    ))}
                  </div>

                  {/* Current File Inspector Box */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h4 className="text-sm font-bold text-white truncate max-w-[280px]">
                          {currentFile.name}
                        </h4>
                        <span className="text-xs text-slate-400 font-mono-numbers">
                          الحجم: {formatBytes(currentFile.size)} • النوع: {currentFile.category}
                        </span>
                      </div>

                      <button
                        onClick={() => runAnalysis(currentFile)}
                        disabled={loading}
                        type="button"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md active:scale-95"
                      >
                        <Sparkles size={13} />
                        <span>{loading ? 'جاري الفحص...' : 'فحص الملف الآن'}</span>
                      </button>
                    </div>

                    {/* Results Box */}
                    {currentResult ? (
                      <div className="space-y-3 mt-4 pt-3 border-t border-slate-800 animate-in fade-in">
                        {/* Badges */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                            <ShieldCheck size={13} />
                            <span>{currentResult.safetyBadge}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-bold">
                            <Cpu size={13} />
                            <span>تصنيف: {currentResult.category}</span>
                          </span>
                        </div>

                        {/* Arabic Summary */}
                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800/80">
                          <span className="text-[10px] font-bold text-purple-400 uppercase block mb-1">
                            ملخص المحتوى (Arabic Summary)
                          </span>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {currentResult.summaryAr}
                          </p>
                        </div>

                        {/* Optimization Tips */}
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2.5">
                          <Lightbulb size={16} className="text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-bold text-amber-300 block mb-0.5">
                              نصيحة تحسين النقل
                            </span>
                            <p className="text-xs text-amber-100 leading-relaxed">
                              {currentResult.tipsAr}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center text-slate-500">
                        <Sparkles size={24} className="mx-auto mb-1 text-purple-400/50" />
                        <p className="text-xs">اضغط على زر «فحص الملف الآن» لبدء التحليل الذكي</p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          ) : (
            /* Troubleshooting & Speed Advice */
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 mb-2">
                  <Zap size={14} />
                  <span>كيف تحقق سرعة نقل تفوق 80 ميغابايت بالثانية؟</span>
                </h4>
                <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside">
                  <li>استخدم شبكة Wi-Fi بتردد 5GHz أو أنشئ نقطة اتصال Hotspot تدعم 5GHz.</li>
                  <li>اجعل المسافة بين الهاتفين أقل من 3 أمتار لتجنب فقدان حزم البيانات.</li>
                  <li>أغلق تطبيقات الخلفية التي تستهلك الشبكة مثل برامج التورنت وتحديثات النظام.</li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                <h4 className="text-xs font-bold text-cyan-400 flex items-center gap-1.5 mb-2">
                  <ShieldCheck size={14} />
                  <span>توافق آيفون وأندرويد والكمبيوتر بدون برامج</span>
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  تطبيق غارب شار يدعم متصفحات Safari وChrome وEdge مباشرة عبر WebRTC وWebShare HTTP.
                  لا يتطلب تثبيت أي تطبيق خارجي على أجهزة الطرف الآخر.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            type="button"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
