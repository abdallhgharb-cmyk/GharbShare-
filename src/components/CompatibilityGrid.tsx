import React from 'react';
import { Share2, Zap, ArrowRight, ExternalLink } from 'lucide-react';
import { soundEffects } from '../utils/audio';

export type ProtocolMode =
  | 'shareit'
  | 'zapya'
  | 'shareme'
  | 'quickshare'
  | 'iphone'
  | 'easyshare'
  | 'android';

interface CompatibilityGridProps {
  onSelectProtocol: (protocol: ProtocolMode) => void;
}

export const CompatibilityGrid: React.FC<CompatibilityGridProps> = ({ onSelectProtocol }) => {
  const protocols = [
    {
      id: 'shareit' as ProtocolMode,
      name: 'شيرت',
      subtitle: 'Direct',
      letter: 'S',
      color: 'bg-blue-600',
      badgeColor: 'bg-blue-600 text-white',
      borderColor: 'border-blue-500/30 hover:border-blue-500',
    },
    {
      id: 'zapya' as ProtocolMode,
      name: 'زابيا',
      subtitle: 'P2P',
      letter: 'Z',
      color: 'bg-amber-500',
      badgeColor: 'bg-amber-500 text-white',
      borderColor: 'border-amber-500/30 hover:border-amber-500',
    },
    {
      id: 'shareme' as ProtocolMode,
      name: 'شرمي',
      subtitle: 'Wi-Fi',
      letter: 'S',
      color: 'bg-sky-500',
      badgeColor: 'bg-sky-500 text-white',
      borderColor: 'border-sky-500/30 hover:border-sky-500',
    },
    {
      id: 'quickshare' as ProtocolMode,
      name: 'شارك',
      subtitle: 'Intent',
      letter: 'S',
      color: 'bg-blue-500',
      badgeColor: 'bg-blue-500 text-white',
      borderColor: 'border-blue-500/30 hover:border-blue-500',
    },
    {
      id: 'iphone' as ProtocolMode,
      name: 'آيفون',
      subtitle: 'Web Share',
      letter: 'i',
      color: 'bg-slate-700',
      badgeColor: 'bg-slate-700 text-white',
      borderColor: 'border-slate-600 hover:border-slate-400',
    },
    {
      id: 'easyshare' as ProtocolMode,
      name: 'ايزي شار',
      subtitle: 'Local',
      letter: 'E',
      color: 'bg-teal-600',
      badgeColor: 'bg-teal-600 text-white',
      borderColor: 'border-teal-500/30 hover:border-teal-500',
    },
    {
      id: 'android' as ProtocolMode,
      name: 'أندرويد',
      subtitle: 'Native',
      letter: 'A',
      color: 'bg-emerald-600',
      badgeColor: 'bg-emerald-600 text-white',
      borderColor: 'border-emerald-500/30 hover:border-emerald-500',
    },
  ];

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-4 shadow-xl">
      {/* Header matching Screenshot: التوافق والاتصال مع مختلف الأنظمة والتطبيقات */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-blue-500/15 text-blue-400">
            <Share2 size={18} />
          </div>
          <div>
            <h3 className="text-sm font-black text-white">التوافق والاتصال مع مختلف الأنظمة والتطبيقات</h3>
            <p className="text-[10px] text-slate-400 mt-0.5">انقر على أي تطبيق لفتح واجهته الخاصة ببروتوكولاته الكاملة</p>
          </div>
        </div>
      </div>

      {/* Grid of 7 Protocol Cards matching Screenshot */}
      <div className="grid grid-cols-2 gap-3">
        {protocols.map((proto) => (
          <button
            key={proto.id}
            onClick={() => {
              onSelectProtocol(proto.id);
              soundEffects.playConnected();
            }}
            type="button"
            className={`group flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-950/70 border ${proto.borderColor} hover:bg-slate-900 transition-all shadow-md active:scale-95 text-center`}
          >
            {/* Circle Badge with letter matching screenshot (S, Z, S, S, i, E, A) */}
            <div
              className={`w-12 h-12 rounded-2xl ${proto.color} flex items-center justify-center text-white font-black text-lg shadow-md mb-2 group-hover:scale-105 transition-transform`}
            >
              {proto.letter}
            </div>

            <span className="text-xs font-black text-white group-hover:text-blue-300 transition-colors">
              {proto.name}
            </span>
            <span className="text-[10px] font-mono text-slate-400 mt-0.5">
              {proto.subtitle}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
