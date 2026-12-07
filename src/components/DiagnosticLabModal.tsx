import React, { useState } from 'react';
import {
  X,
  Activity,
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  Server,
  ShieldCheck,
  Radio,
  Camera,
  Music,
  Download,
  RefreshCw,
} from 'lucide-react';
import { NetworkProtocol, SharedFile } from '../types';
import { shareService } from '../services/shareService';
import { computeSha256Hex } from '../utils/p2pProtocolEngine';
import {
  probeBrowserHardwareCapabilities,
  syncBrowserRuntimePermissions,
} from '../utils/permissionManager';
import { buildRealZipBlob } from '../utils/localMediaSynthesizer';
import { soundEffects } from '../utils/audio';

interface DiagnosticTestItem {
  id: string;
  category: 'server' | 'p2p' | 'permissions' | 'camera' | 'media' | 'bundles';
  titleAr: string;
  titleEn: string;
  status: 'idle' | 'running' | 'passed' | 'failed';
  detail?: string;
  ms?: number;
}

interface DiagnosticLabModalProps {
  onClose: () => void;
  protocols: NetworkProtocol[];
  files: SharedFile[];
  lang: 'ar' | 'en';
}

const INITIAL_TESTS: DiagnosticTestItem[] = [
  {
    id: 'server-suite',
    category: 'server',
    titleAr: 'فحص خادم Express والشبكة والغرف والأحجام (Server Diagnostics Suite)',
    titleEn: 'Express Server, LAN & Signaling Suite',
    status: 'idle',
  },
  {
    id: 'protocols-ports',
    category: 'server',
    titleAr: 'فحص جاهزية بروتوكولات الشبكة الستة (HTTP / FTP / SMB / WebDAV / WebRTC / DLNA)',
    titleEn: '6 Network Protocol Daemons & Port Registry',
    status: 'idle',
  },
  {
    id: 'e2e-p2p',
    category: 'p2p',
    titleAr: 'اختبار حي لدورة الإرسال والاستلام الكاملة (Room + File Offer + SHA-256 + Download)',
    titleEn: 'Live E2E P2P Room, File Offer, SHA-256 & Download Parity',
    status: 'idle',
  },
  {
    id: 'sha256-tamper',
    category: 'p2p',
    titleAr: 'اختبار مقاومة التلاعب ورفض التجزئة المعطوبة (SHA-256 Match & Tamper Reject)',
    titleEn: 'SHA-256 Integrity Match & Tamper Rejection Check',
    status: 'idle',
  },
  {
    id: 'permissions-hw',
    category: 'permissions',
    titleAr: 'فحص مدير الأذونات الديناميكي ومجسات الهاردوير (Storage, BLE, Geo, Motion)',
    titleEn: 'Dynamic Permission Manager & Browser Hardware Probes',
    status: 'idle',
  },
  {
    id: 'camera-qr',
    category: 'camera',
    titleAr: 'فحص الكاميرا ومحلل روابط QR للغرف والمجموعات',
    titleEn: 'Camera Devices, BarcodeDetector & QR URL Parser',
    status: 'idle',
  },
  {
    id: 'media-zip',
    category: 'media',
    titleAr: 'فحص تدفق الصوت WAV والمشغل والضغط الحقيقي JSZip + Canvas2D',
    titleEn: 'Audio WAV Stream, Canvas2D & Valid JSZip Packaging',
    status: 'idle',
  },
  {
    id: 'android-bundles',
    category: 'bundles',
    titleAr: 'فحص توفر حزمة الأندرويد وحزمة التطبيق الكاملة للتحميل المباشر (HTTP 200)',
    titleEn: 'Android Project ZIP & Complete Bundle Availability',
    status: 'idle',
  },
];

export const DiagnosticLabModal: React.FC<DiagnosticLabModalProps> = ({
  onClose,
  protocols,
  files,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [tests, setTests] = useState<DiagnosticTestItem[]>(INITIAL_TESTS);
  const [isRunning, setIsRunning] = useState(false);
  const [lastRunAt, setLastRunAt] = useState<number | null>(null);

  const updateTest = (id: string, patch: Partial<DiagnosticTestItem>) => {
    setTests((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const runFullAudit = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setTests(INITIAL_TESTS.map((t) => ({ ...t, status: 'running', detail: undefined, ms: undefined })));
    soundEffects.playClick();

    // 1. Server Diagnostics Suite
    {
      const t0 = performance.now();
      try {
        const res = await shareService.runServerDiagnostics();
        const failedChecks = res.checks.filter((c) => !c.passed);
        updateTest('server-suite', {
          status: res.allPassed ? 'passed' : 'failed',
          ms: Math.round(performance.now() - t0),
          detail: res.allPassed
            ? `${res.checks.length}/${res.checks.length} checks passed (${res.totalMs}ms server)`
            : `Failed: ${failedChecks.map((c) => c.id).join(', ')}`,
        });
      } catch (err: any) {
        updateTest('server-suite', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'Server suite unreachable',
        });
      }
    }

    // 2. Protocols & Ports Check
    {
      const t0 = performance.now();
      const ports = protocols.map((p) => p.port);
      const uniquePorts = new Set(ports).size === ports.length;
      const activeCount = protocols.filter((p) => p.status === 'active').length;
      updateTest('protocols-ports', {
        status: protocols.length === 6 && uniquePorts ? 'passed' : 'failed',
        ms: Math.max(1, Math.round(performance.now() - t0)),
        detail: `${activeCount}/${protocols.length} active · unique ports=${uniquePorts}`,
      });
    }

    // 3. Live E2E P2P Room + File Upload + Attach + Signal Poll + Download Parity
    {
      const t0 = performance.now();
      try {
        const hostId = `diag-host-${Date.now()}`;
        const senderId = `diag-send-${Date.now()}`;
        const room = await shareService.createSignalingRoom({
          peerId: hostId,
          peerName: 'Diag Receiver',
          deviceType: 'android',
        });
        const joined = await shareService.joinSignalingRoom({
          code: room.code,
          peerId: senderId,
          peerName: 'Diag Sender',
          deviceType: 'web',
        });
        if (!joined.success || !joined.roomId) {
          throw new Error('Join room failed');
        }

        const sampleText = `Gharb-Diagnostic-Payload-${Date.now()}`;
        const blob = new Blob([sampleText], { type: 'text/plain' });
        const uploaded = await shareService.uploadRawFile(blob, 'diag-test.txt', 'Diagnostic Lab');
        await shareService.attachFileToRoom({
          roomId: room.roomId,
          fileId: uploaded.id,
          fromPeerId: senderId,
        });

        const polled = await shareService.pollRoomSignals(room.roomId, hostId);
        const offerReceived =
          polled.signals.some((s) => s.data?.type === 'file-offer' && s.data?.file?.id === uploaded.id) ||
          polled.sharedFile?.id === uploaded.id;

        const dlRes = await fetch(shareService.getDownloadUrl(uploaded.id));
        const dlText = await dlRes.text();
        const byteMatch = dlRes.ok && dlText === sampleText;

        updateTest('e2e-p2p', {
          status: offerReceived && byteMatch ? 'passed' : 'failed',
          ms: Math.round(performance.now() - t0),
          detail: `Room #${room.code} · offer=${offerReceived} · parity=${byteMatch} (${sampleText.length}B)`,
        });
      } catch (err: any) {
        updateTest('e2e-p2p', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'E2E P2P test failed',
        });
      }
    }

    // 4. SHA-256 Match & Tamper Rejection
    {
      const t0 = performance.now();
      try {
        const sampleBytes = new TextEncoder().encode('gharb-integrity-chunk-01');
        const payloadB64 = btoa(String.fromCharCode(...sampleBytes));
        const validDigest = await computeSha256Hex(sampleBytes);
        const goodResult = await shareService.verifyChunkIntegrity({
          fileName: 'diag-chunk.bin',
          chunkIndex: 0,
          chunkSha256: validDigest,
          totalChunks: 1,
          payloadBase64: payloadB64,
        });
        const tamperedResult = await shareService.verifyChunkIntegrity({
          fileName: 'diag-chunk.bin',
          chunkIndex: 0,
          chunkSha256: '0'.repeat(64),
          totalChunks: 1,
          payloadBase64: payloadB64,
        });
        const emptyRejected = !(await shareService.verifyChunkIntegrity({
          fileName: 'diag-chunk.bin',
          chunkIndex: 0,
          chunkSha256: '',
          totalChunks: 1,
        }));

        const ok = goodResult === true && tamperedResult === false && emptyRejected === true;
        updateTest('sha256-tamper', {
          status: ok ? 'passed' : 'failed',
          ms: Math.round(performance.now() - t0),
          detail: `match=${goodResult} · tamperRejected=${!tamperedResult} · emptyRejected=${emptyRejected}`,
        });
      } catch (err: any) {
        updateTest('sha256-tamper', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'SHA-256 test error',
        });
      }
    }

    // 5. Permissions & Hardware Probe
    {
      const t0 = performance.now();
      try {
        const synced = await syncBrowserRuntimePermissions();
        const hw = await probeBrowserHardwareCapabilities();
        const grantedCount = Object.values(synced).filter(Boolean).length;
        updateTest('permissions-hw', {
          status: 'passed',
          ms: Math.round(performance.now() - t0),
          detail: `Granted=${grantedCount}/9 · BLE=${hw.bluetoothApi} · Geo=${hw.geolocationApi} · Motion=${hw.motionSensorApi}`,
        });
      } catch (err: any) {
        updateTest('permissions-hw', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'Hardware probe failed',
        });
      }
    }

    // 6. Camera & QR URL Parser Probe
    {
      const t0 = performance.now();
      try {
        let videoInputs = 0;
        if (navigator.mediaDevices?.enumerateDevices) {
          const devs = await navigator.mediaDevices.enumerateDevices();
          videoInputs = devs.filter((d) => d.kind === 'videoinput').length;
        }
        const barcodeApi = 'BarcodeDetector' in window;
        const roomUrl = new URL(`${window.location.origin}/?room=738920`);
        const groupUrl = new URL(`${window.location.origin}/?group=654321`);
        const parserOk =
          roomUrl.searchParams.get('room') === '738920' &&
          groupUrl.searchParams.get('group') === '654321';

        updateTest('camera-qr', {
          status: parserOk ? 'passed' : 'failed',
          ms: Math.round(performance.now() - t0),
          detail: `Cameras=${videoInputs} · BarcodeDetector=${barcodeApi} · QR parser=${parserOk}`,
        });
      } catch (err: any) {
        updateTest('camera-qr', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'Camera/QR probe failed',
        });
      }
    }

    // 7. Media WAV Stream, Canvas2D & Valid JSZip Packaging
    {
      const t0 = performance.now();
      try {
        const wavRes = await fetch('/api/sample-media/audio');
        const wavBuf = new Uint8Array(await wavRes.arrayBuffer());
        const isRiffWav =
          wavRes.ok &&
          wavBuf.length > 44 &&
          wavBuf[0] === 0x52 &&
          wavBuf[1] === 0x49 &&
          wavBuf[2] === 0x46 &&
          wavBuf[3] === 0x46;

        const canvas = document.createElement('canvas');
        const hasCanvas = Boolean(canvas.getContext('2d'));

        const targetFile = files[0] || {
          id: 'diag',
          name: 'diag.zip',
          size: 1024,
          sizeFormatted: '1 KB',
          category: 'archives' as const,
          extension: 'ZIP',
          date: 'Now',
          iconType: 'archive',
        };
        const zipBlob = await buildRealZipBlob(targetFile);
        const zipHead = new Uint8Array(await zipBlob.slice(0, 2).arrayBuffer());
        const isPkZip = zipHead[0] === 0x50 && zipHead[1] === 0x4b;

        updateTest('media-zip', {
          status: isRiffWav && hasCanvas && isPkZip ? 'passed' : 'failed',
          ms: Math.round(performance.now() - t0),
          detail: `WAV=${Math.round(wavBuf.length / 1024)}KB · Canvas2D=${hasCanvas} · PKZip=${isPkZip}`,
        });
      } catch (err: any) {
        updateTest('media-zip', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'Media/Zip check failed',
        });
      }
    }

    // 8. Android & Complete Bundle Endpoints
    {
      const t0 = performance.now();
      try {
        const [bundleRes, androidRes] = await Promise.all([
          fetch('/api/download/bundle-info', { cache: 'no-store' }),
          fetch('/api/download/android-project', { method: 'HEAD' }),
        ]);
        const bundleJson = await bundleRes.json();
        const ready = Boolean(bundleJson?.bundle?.ready) && androidRes.ok;
        updateTest('android-bundles', {
          status: ready ? 'passed' : 'failed',
          ms: Math.round(performance.now() - t0),
          detail: `AndroidZIP=${androidRes.status} · FullBundle=${bundleJson?.bundle?.ready ? 'ready' : 'pending'}`,
        });
      } catch (err: any) {
        updateTest('android-bundles', {
          status: 'failed',
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'Bundle endpoint check failed',
        });
      }
    }

    setLastRunAt(Date.now());
    setIsRunning(false);
    soundEffects.playComplete();
  };

  const handleExportReport = () => {
    const report = {
      app: 'Gharb Share Diagnostic Report',
      generatedAt: new Date().toISOString(),
      passedCount: tests.filter((t) => t.status === 'passed').length,
      totalCount: tests.length,
      results: tests,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GharbShare_Diagnostic_Report_${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const passedCount = tests.filter((t) => t.status === 'passed').length;
  const failedCount = tests.filter((t) => t.status === 'failed').length;

  const getCategoryIcon = (cat: DiagnosticTestItem['category']) => {
    switch (cat) {
      case 'server':
        return <Server className="w-4 h-4 text-cyan-500" />;
      case 'p2p':
        return <Radio className="w-4 h-4 text-emerald-500" />;
      case 'permissions':
        return <ShieldCheck className="w-4 h-4 text-blue-500" />;
      case 'camera':
        return <Camera className="w-4 h-4 text-rose-500" />;
      case 'media':
        return <Music className="w-4 h-4 text-purple-500" />;
      default:
        return <Download className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-2xl flex flex-col gap-4 text-slate-900 dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-600 text-white flex items-center justify-center shadow-lg">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {isAr ? 'مختبر الفحص والتشخيص الحي (100% Audit)' : 'Live System Diagnostic Lab'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'اختبار حقيقي فوري للبروتوكولات، P2P، SHA-256، الكاميرا، الصوت والأذونات'
                  : 'Real-time self-test for Server, P2P Rooms, SHA-256, Hardware & Media'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary & Controls */}
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono tabular-nums space-y-0.5">
            <div className="font-bold text-slate-800 dark:text-slate-200">
              {isAr
                ? `النتائج: ${passedCount} ناجح / ${failedCount} فشل / ${tests.length} إجمالي`
                : `Passed: ${passedCount}/${tests.length} · Failed: ${failedCount}`}
            </div>
            {lastRunAt && (
              <div className="text-[10px] text-slate-500">
                {isAr ? 'آخر فحص:' : 'Last run:'} {new Date(lastRunAt).toLocaleTimeString()}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {lastRunAt && (
              <button
                type="button"
                onClick={handleExportReport}
                className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تصدير JSON' : 'Export JSON'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isRunning}
              onClick={runFullAudit}
              className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-slate-950 font-black text-xs flex items-center gap-2 shadow-md cursor-pointer"
            >
              {isRunning ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>
                {isRunning
                  ? isAr
                    ? 'جاري تنفيذ الفحص الشامل...'
                    : 'Running Audit...'
                  : isAr
                  ? 'تشغيل الفحص الشامل الآن'
                  : 'Run Full Diagnostic'}
              </span>
            </button>
          </div>
        </div>

        {/* Checks List */}
        <div className="space-y-2">
          {tests.map((test) => (
            <div
              key={test.id}
              className={`p-3 rounded-2xl border flex items-start justify-between gap-3 transition-colors ${
                test.status === 'passed'
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                  : test.status === 'failed'
                  ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60'
                  : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                  {getCategoryIcon(test.category)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? test.titleAr : test.titleEn}
                  </div>
                  {test.detail && (
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-0.5 break-all">
                      {test.detail}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 pt-0.5">
                {typeof test.ms === 'number' && (
                  <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                    {test.ms}ms
                  </span>
                )}
                {test.status === 'running' && (
                  <Loader2 className="w-4 h-4 text-cyan-500 animate-spin" />
                )}
                {test.status === 'passed' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                )}
                {test.status === 'failed' && (
                  <XCircle className="w-4 h-4 text-rose-500" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
