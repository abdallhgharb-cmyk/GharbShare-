import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  Wifi,
  HardDrive,
  Camera,
  Radio,
  CheckCircle2,
  Lock,
  Bell,
  MapPin,
  DownloadCloud,
  Cpu,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { soundEffects } from '../utils/audio';
import {
  PERMISSION_SPECS,
  PermissionActionScope,
  PermissionKey,
  PermissionSpec,
  loadPermissionStates,
  savePermissionStates,
  syncBrowserRuntimePermissions,
  requestDynamicPermission,
  getMissingPermissionsForAction,
} from '../utils/permissionManager';

interface PermissionsModalProps {
  onClose: () => void;
  lang?: 'ar' | 'en';
  requiredForAction?: PermissionActionScope | null;
  onContinueAction?: () => void;
}

export const PermissionsModal: React.FC<PermissionsModalProps> = ({
  onClose,
  lang = 'ar',
  requiredForAction = null,
  onContinueAction,
}) => {
  const isAr = lang === 'ar';
  const [permissionStates, setPermissionStates] = useState<Record<PermissionKey, boolean>>(() =>
    loadPermissionStates()
  );
  const [requestingKey, setRequestingKey] = useState<PermissionKey | 'all' | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    syncBrowserRuntimePermissions(loadPermissionStates()).then((synced) => {
      if (active) {
        setPermissionStates(synced);
        savePermissionStates(synced);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updatePermission = (key: PermissionKey, granted: boolean) => {
    setPermissionStates((prev) => {
      const next = { ...prev, [key]: granted };
      savePermissionStates(next);
      return next;
    });
  };

  const handleRequestSingle = async (spec: PermissionSpec) => {
    soundEffects.playClick();
    if (permissionStates[spec.key]) {
      // Allow toggling off to test dynamic auto-prompt behavior
      updatePermission(spec.key, false);
      setStatusNotice(
        isAr
          ? `تم إيقاف "${spec.titleAr}" مؤقتاً — سيطلب التطبيق الإذن تلقائياً عند الحاجة.`
          : `Paused "${spec.titleEn}" — Permission Manager will re-prompt dynamically.`
      );
      return;
    }

    setRequestingKey(spec.key);
    try {
      const res = await requestDynamicPermission(spec.key);
      updatePermission(spec.key, res.granted);
      setStatusNotice(isAr ? res.detailAr : res.detailEn);
    } finally {
      setRequestingKey(null);
    }
  };

  const missingForScope = requiredForAction
    ? getMissingPermissionsForAction(requiredForAction, permissionStates)
    : [];

  const visibleSpecs = requiredForAction
    ? [
        ...PERMISSION_SPECS.filter((s) => s.requiredFor.includes(requiredForAction)),
        ...PERMISSION_SPECS.filter((s) => !s.requiredFor.includes(requiredForAction)),
      ]
    : PERMISSION_SPECS;

  const handleGrantMissingAndContinue = async () => {
    soundEffects.playClick();
    setRequestingKey('all');
    try {
      const targets =
        missingForScope.length > 0
          ? missingForScope
          : PERMISSION_SPECS.filter((s) => !permissionStates[s.key]);

      const nextStates = { ...permissionStates };
      for (const spec of targets) {
        const res = await requestDynamicPermission(spec.key);
        nextStates[spec.key] = res.granted;
      }
      setPermissionStates(nextStates);
      savePermissionStates(nextStates);
      soundEffects.playConnected();

      if (requiredForAction && onContinueAction) {
        onContinueAction();
      } else {
        setStatusNotice(
          isAr
            ? 'تم تفعيل جميع الأذونات المطلوبة بنجاح (متوافق مع Android 5.0 - 15).'
            : 'All required permissions enabled (Android 5.0 - 15).'
        );
      }
    } finally {
      setRequestingKey(null);
    }
  };

  const getIcon = (key: PermissionKey) => {
    switch (key) {
      case 'wifi_direct':
      case 'nearby_wifi':
        return <Wifi size={18} className="text-emerald-400 shrink-0" />;
      case 'storage_all':
        return <HardDrive size={18} className="text-blue-400 shrink-0" />;
      case 'fine_location':
        return <MapPin size={18} className="text-amber-400 shrink-0" />;
      case 'camera':
        return <Camera size={18} className="text-rose-400 shrink-0" />;
      case 'bluetooth':
        return <Radio size={18} className="text-cyan-400 shrink-0" />;
      case 'notifications':
        return <Bell size={18} className="text-purple-400 shrink-0" />;
      case 'background_service':
        return <Cpu size={18} className="text-teal-400 shrink-0" />;
      case 'install_packages':
        return <DownloadCloud size={18} className="text-indigo-400 shrink-0" />;
    }
  };

  const grantedCount = PERMISSION_SPECS.filter((s) => permissionStates[s.key]).length;
  const actionLabel =
    requiredForAction === 'send'
      ? isAr
        ? 'وضع الإرسال المباشر P2P'
        : 'P2P Send Mode'
      : requiredForAction === 'receive'
      ? isAr
        ? 'وضع الاستقبال والرادار'
        : 'Receive & Radar Mode'
      : requiredForAction === 'camera'
      ? isAr
        ? 'الكاميرا ومسح QR'
        : 'Camera & QR Scanner'
      : isAr
      ? 'إدارة الملفات والتطبيقات'
      : 'Files & Apps Manager';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in overflow-y-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white"
          title={isAr ? 'رجوع' : 'Back'}
        >
          <ArrowRight size={22} />
        </button>

        <h3 className="text-base font-bold text-white flex items-center gap-1.5">
          <ShieldCheck size={18} className="text-emerald-400" />
          <span>{isAr ? 'مدير الأذونات التلقائي' : 'Dynamic Permission Manager'}</span>
        </h3>

        <span className="text-xs font-mono text-emerald-400 tabular-nums">
          {grantedCount}/{PERMISSION_SPECS.length}
        </span>
      </div>

      <div className="flex-1 max-w-lg mx-auto w-full p-4 space-y-4 pb-24">
        {/* Dynamic Context Banner when triggered automatically */}
        {requiredForAction && (
          <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 text-right space-y-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <AlertTriangle size={16} className="shrink-0" />
              <span>
                {isAr
                  ? `يلزم تفعيل ${missingForScope.length} أذونات قبل فتح ${actionLabel}`
                  : `${missingForScope.length} permission(s) needed for ${actionLabel}`}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isAr
                ? 'يطلب غارب شار الأذونات المطلوبة فقط عند الحاجة ويشرح لك سبب كل إذن لضمان نقل آمن وسلس دون انقطاع.'
                : 'Gharb Share requests permissions contextually with full transparency.'}
            </p>
          </div>
        )}

        {/* Security Pledge Card */}
        <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-3xl p-4 shadow-xl text-right space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-400 font-black text-sm">
            <Lock size={16} />
            <span>
              {isAr
                ? 'توافق كامل (Android 5.0 – Android 15) · خصوصية محلية'
                : 'Android 5.0 – 15 Compatible · Air-Gapped'}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isAr
              ? 'اضغط على أي إذن لاختبار التفعيل أو الإيقاف الديناميكي ومراجعة سبب طلبه. عند إيقاف أي إذن، سيعيد مدير الأذونات طلبه تلقائياً مع الشرح عند بدء الإرسال أو الاستلام.'
              : 'Tap any permission to test dynamic granting or pausing. Disabled permissions trigger automatic contextual rationale prompts.'}
          </p>
        </div>

        {statusNotice && (
          <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-xs text-cyan-200 text-right">
            {statusNotice}
          </div>
        )}

        {/* Permissions List */}
        <div className="space-y-2.5">
          {visibleSpecs.map((spec) => {
            const isGranted = permissionStates[spec.key];
            const isHighlighted = requiredForAction && spec.requiredFor.includes(requiredForAction);
            const isBusy = requestingKey === spec.key || requestingKey === 'all';
            return (
              <div
                key={spec.key}
                className={`p-3.5 rounded-2xl border text-right space-y-2 transition-all ${
                  isGranted
                    ? 'bg-slate-900/90 border-emerald-500/35'
                    : isHighlighted
                    ? 'bg-amber-950/25 border-amber-500/50'
                    : 'bg-slate-900/50 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRequestSingle(spec)}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      isGranted
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400'
                    }`}
                  >
                    <CheckCircle2 size={12} />
                    <span>
                      {isBusy
                        ? isAr
                          ? 'جاري الطلب...'
                          : 'Requesting...'
                        : isGranted
                        ? isAr
                          ? 'مفعّل'
                          : 'Granted'
                        : isAr
                        ? 'منح الإذن'
                        : 'Grant Now'}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      {isAr ? spec.titleAr : spec.titleEn}
                    </span>
                    {getIcon(spec.key)}
                  </div>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {isAr ? spec.rationaleAr : spec.rationaleEn}
                </p>

                <div className="flex items-center justify-end gap-2 text-[10px] text-slate-400 font-mono">
                  <span>
                    {spec.isRestricted
                      ? isAr
                        ? 'إذن نظام متقدم'
                        : 'Restricted Permission'
                      : isAr
                      ? 'إذن تشغيل ديناميكي'
                      : 'Runtime Permission'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{spec.androidRange}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Footer */}
        <div className="space-y-2 pt-2">
          {(missingForScope.length > 0 || grantedCount < PERMISSION_SPECS.length) && (
            <button
              onClick={handleGrantMissingAndContinue}
              disabled={requestingKey !== null}
              type="button"
              className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition-all shadow-lg"
            >
              <Sparkles size={16} />
              <span>
                {requiredForAction
                  ? isAr
                    ? 'تفعيل الأذونات المطلوبة والمتابعة فوراً'
                    : 'Grant Required & Continue'
                  : isAr
                  ? 'تفعيل جميع الأذونات الناقصة دفعة واحدة'
                  : 'Grant All Missing Permissions'}
              </span>
            </button>
          )}

          <button
            onClick={() => {
              if (requiredForAction && missingForScope.length === 0 && onContinueAction) {
                onContinueAction();
              } else {
                onClose();
              }
            }}
            type="button"
            className="w-full min-h-[44px] py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors"
          >
            {requiredForAction && missingForScope.length === 0
              ? isAr
                ? 'المتابعة الآن'
                : 'Continue Now'
              : isAr
              ? 'إغلاق وحفظ الحالة'
              : 'Save & Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
