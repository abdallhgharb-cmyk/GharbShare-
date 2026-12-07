import React, { useState } from 'react';
import {
  Lock,
  Unlock,
  ShieldCheck,
  ArrowRight,
  Eye,
  Trash2,
  Share2,
  Plus,
  KeyRound,
  FileCheck2,
  Check
} from 'lucide-react';
import { TransferFile } from '../types';
import { formatBytes } from '../utils/format';
import { soundEffects } from '../utils/audio';

interface VaultModalProps {
  onClose: () => void;
  vaultFiles: TransferFile[];
  onRemoveFromVault: (fileId: string) => void;
  onOpenFile: (file: TransferFile) => void;
  onAddFilesToVault: (newFiles: File[]) => void;
}

export const VaultModal: React.FC<VaultModalProps> = ({
  onClose,
  vaultFiles,
  onRemoveFromVault,
  onOpenFile,
  onAddFilesToVault,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState(false);
  const [currentSecretPin, setCurrentSecretPin] = useState(() => {
    return localStorage.getItem('gharb_vault_pin') || '1234';
  });

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPinInput.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) return;
    localStorage.setItem('gharb_vault_pin', cleaned);
    setCurrentSecretPin(cleaned);
    setNewPinInput('');
    setIsChangingPin(false);
    setPinSavedMsg(true);
    soundEffects.playConnected();
    setTimeout(() => setPinSavedMsg(false), 2500);
  };

  const handleDigitPress = (digit: string) => {
    if (pin.length < 4) {
      const next = pin + digit;
      setPin(next);
      soundEffects.playClick();
      if (next.length === 4) {
        if (next === currentSecretPin) {
          setIsAuthenticated(true);
          setPin('');
          setPinError(false);
          soundEffects.playConnected();
        } else {
          setPinError(true);
          setTimeout(() => {
            setPin('');
            setPinError(false);
          }, 800);
        }
      }
    }
  };

  const handleDeleteDigit = () => {
    setPin((prev) => prev.slice(0, -1));
    soundEffects.playClick();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in overflow-y-auto">
      {/* Top Header with Back Button */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="p-2 rounded-xl text-slate-300 hover:text-white"
          title="رجوع"
        >
          <ArrowRight size={22} />
        </button>

        <h3 className="text-base font-bold text-white flex items-center gap-1.5">
          <Lock size={18} className="text-emerald-400" />
          <span>الخزانة المشفرة (Media Vault)</span>
        </h3>

        <div className="w-8" />
      </div>

      {!isAuthenticated ? (
        /* PIN Entry Keypad */
        <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-xs mx-auto text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-4 border border-emerald-500/30 shadow-lg shadow-emerald-950/60">
            <ShieldCheck size={32} />
          </div>

          <h3 className="text-lg font-black text-white mb-1">الخزانة محمية برمز سري</h3>
          <p className="text-xs text-slate-400 mb-6">
            أدخل رمز PIN المكون من 4 أرقام لفتح ملفاتك الخاصة المشفرة (الافتراضي: 1234)
          </p>

          {/* PIN Dots */}
          <div className="flex items-center gap-4 mb-8">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-4 h-4 rounded-full transition-all duration-200 ${
                  pin.length > i
                    ? 'bg-emerald-400 scale-110 shadow-md shadow-emerald-500/50'
                    : 'bg-slate-800 border border-slate-700'
                } ${pinError ? 'bg-rose-500 animate-shake' : ''}`}
              />
            ))}
          </div>

          {/* Number Pad */}
          <div className="grid grid-cols-3 gap-3 w-full">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((item, idx) => {
              if (item === '') return <div key={idx} />;
              return (
                <button
                  key={idx}
                  onClick={() => {
                    if (item === '⌫') handleDeleteDigit();
                    else handleDigitPress(item);
                  }}
                  type="button"
                  className="flex items-center justify-center h-14 rounded-2xl bg-slate-900 border border-slate-800 text-lg font-mono-numbers font-black text-white hover:bg-slate-800 active:scale-95 transition-all shadow-md"
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Authenticated Vault View */
        <div className="flex-1 max-w-lg mx-auto w-full p-4">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div>
              <h4 className="text-sm font-bold text-white">الملفات السرية في الخزانة ({vaultFiles.length})</h4>
              <p className="text-[11px] text-slate-400">تشفير محلي آمن لا يظهر في معرض الهاتف العام</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsChangingPin(!isChangingPin)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-slate-300 text-xs font-bold"
              >
                <KeyRound size={13} className="text-emerald-400" />
                <span>تغيير PIN</span>
              </button>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer transition-all active:scale-95 shadow-md">
                <Plus size={14} />
                <span>إضافة للخزانة</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      onAddFilesToVault(Array.from(e.target.files));
                      soundEffects.playConnected();
                    }
                  }}
                />
              </label>
            </div>
          </div>

          {pinSavedMsg && (
            <div className="mb-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
              <Check size={14} />
              <span>تم تحديث رمز PIN للخزانة بنجاح</span>
            </div>
          )}

          {isChangingPin && (
            <form onSubmit={handleSaveNewPin} className="mb-4 p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="رمز جديد (4 أرقام)"
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={newPinInput.length !== 4}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
              >
                حفظ
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {vaultFiles.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all shadow-md"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                    <Lock size={18} />
                  </div>
                  <div className="overflow-hidden">
                    <h5 className="text-xs font-bold text-white truncate max-w-[200px]">{f.name}</h5>
                    <span className="text-[10px] font-mono-numbers text-slate-400">
                      {formatBytes(f.size)} • مشفر محلياً
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenFile(f)}
                    className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                    title="معاينة"
                  >
                    <Eye size={15} />
                  </button>
                  <button
                    onClick={() => {
                      onRemoveFromVault(f.id);
                      soundEffects.playClick();
                    }}
                    className="p-2 rounded-xl bg-slate-800 text-amber-400 hover:text-amber-300"
                    title="استخراج من الخزانة للمعرض العام"
                  >
                    <Unlock size={15} />
                  </button>
                </div>
              </div>
            ))}

            {vaultFiles.length === 0 && (
              <div className="py-16 text-center text-slate-500 border border-dashed border-slate-800 rounded-3xl p-6">
                <Lock size={36} className="mx-auto mb-2 text-emerald-500/40" />
                <p className="text-xs font-bold text-white">الخزانة فارغة حالياً</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  يمكنك نقل أي صورة أو فيديو للخزانة من شاشة المعاينة أو بالنقر على "إضافة للخزانة"
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
