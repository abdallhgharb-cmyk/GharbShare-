import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  ArrowRight,
  Send,
  Copy,
  Check,
  QrCode,
  Download,
  Upload,
  Loader2,
  Radio,
  FileCheck2,
  Smartphone,
  RefreshCw,
  X,
} from 'lucide-react';
import { SharedFile } from '../types';
import { QrCanvas } from './QrCanvas';
import { soundEffects } from '../utils/audio';
import { formatBytes, detectCategory } from '../utils/format';
import { uploadSharedFileToServer } from '../utils/fileHelpers';
import { shareService, RoomSharedFileInfo } from '../services/shareService';

interface GroupShareModalProps {
  mode: 'create' | 'join';
  onClose: () => void;
  onBroadcastToGroup: (groupCode: string, sharedFile?: SharedFile) => void;
  lang?: 'ar' | 'en';
  availableFiles?: SharedFile[];
  selectedFiles?: SharedFile[];
  initialGroupCode?: string;
  onFileUploaded?: (localId: string, serverFileId: string) => void;
  onRecordHistory?: (
    file: SharedFile,
    peerName: string,
    direction: 'sent' | 'received'
  ) => void;
}

interface RoomMember {
  id: string;
  name: string;
  deviceType: string;
}

export const GroupShareModal: React.FC<GroupShareModalProps> = ({
  mode: initialMode,
  onClose,
  onBroadcastToGroup,
  lang = 'ar',
  availableFiles = [],
  selectedFiles = [],
  initialGroupCode,
  onFileUploaded,
  onRecordHistory,
}) => {
  const isAr = lang === 'ar';
  const [activeMode, setActiveMode] = useState<'create' | 'join'>(
    initialGroupCode ? 'join' : initialMode
  );
  const [groupCode, setGroupCode] = useState(initialGroupCode || '......');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [inputCode, setInputCode] = useState(initialGroupCode || '');
  const [joined, setJoined] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPreparingRoom, setIsPreparingRoom] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [peerId] = useState(() => `grp-${Math.random().toString(36).substring(2, 8)}`);

  // Selected single file for unified broadcast
  const [chosenFile, setChosenFile] = useState<SharedFile | null>(
    () => selectedFiles[0] || availableFiles[0] || null
  );
  const [liveSharedFile, setLiveSharedFile] = useState<RoomSharedFileInfo | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([
    {
      id: 'self',
      name: isAr ? 'جهاز البث الرئيسي (أنت)' : 'Broadcast Host (You)',
      deviceType: 'Web Host',
    },
  ]);
  const [downloadedNotice, setDownloadedNotice] = useState(false);

  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Create & publish a unified QR Broadcast Room for a single file
  const startBroadcastRoomForFile = async (targetFile: SharedFile | null) => {
    setIsPreparingRoom(true);
    setErrorMsg(null);
    try {
      let serverId = targetFile?.serverFileId;
      let resolvedName = targetFile?.name || 'GharbShare_Broadcast.txt';
      let resolvedSize = targetFile?.size || 1024;

      if (targetFile && !serverId) {
        const uploaded = await uploadSharedFileToServer(targetFile, 'Unified QR Broadcast');
        if (uploaded) {
          serverId = uploaded.fileId;
          onFileUploaded?.(targetFile.id, uploaded.fileId);
        }
      }

      const data = await shareService.createSignalingRoom({
        peerId,
        peerName: isAr ? 'منشئ البث (أنت)' : 'Host (You)',
        deviceType: 'web',
        sharedFileId: serverId,
      });

      setGroupCode(data.code || '781942');
      setRoomId(data.roomId);
      setJoined(true);
      setMembers([
        {
          id: peerId,
          name: isAr ? 'جهاز البث الرئيسي (أنت)' : 'Host (You)',
          deviceType: 'Web Host',
        },
      ]);

      if (serverId) {
        setLiveSharedFile({
          id: serverId,
          name: resolvedName,
          size: resolvedSize,
          type: 'application/octet-stream',
          downloadCount: 0,
          downloadUrl: shareService.getDownloadUrl(serverId),
        });
      }
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذر إنشاء غرفة البث على الخادم، تحقق من الاتصال'
          : 'Failed to initialize broadcast room'
      );
    } finally {
      setIsPreparingRoom(false);
    }
  };

  // Auto-create broadcast room in create mode
  useEffect(() => {
    if (activeMode !== 'create') return;
    startBroadcastRoomForFile(chosenFile);
  }, [activeMode]);

  // Auto-join when initialGroupCode is provided via scanned unified QR (?group=CODE)
  useEffect(() => {
    if (initialGroupCode && initialGroupCode.trim().length >= 4) {
      joinRoomWithCode(initialGroupCode.trim());
    }
  }, [initialGroupCode]);

  // Live poll peers & live download counter every 2 seconds
  useEffect(() => {
    if (!joined || !roomId) return;
    const interval = setInterval(async () => {
      try {
        const data = await shareService.pollRoomSignals(roomId, peerId);
        if (Array.isArray(data.peers) && data.peers.length > 0) {
          setMembers(
            data.peers.map((p) => ({
              id: p.id,
              name: p.id === peerId ? `${p.name} (${isAr ? 'أنت' : 'You'})` : p.name,
              deviceType: p.deviceType || 'web',
            }))
          );
        }
        if (data.sharedFile) {
          setLiveSharedFile(data.sharedFile);
        }
      } catch {
        // Ignore transient polling hiccups
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [joined, roomId, peerId, isAr]);

  const joinRoomWithCode = async (codeToJoin: string) => {
    const cleaned = codeToJoin.trim();
    if (cleaned.length < 4) {
      setErrorMsg(
        isAr ? 'يرجى إدخال رمز الغرفة المكون من 6 أرقام' : 'Enter a valid 6-digit room PIN'
      );
      return;
    }
    setIsJoining(true);
    setErrorMsg(null);
    try {
      const data = await shareService.joinSignalingRoom({
        code: cleaned,
        peerId,
        peerName: isAr ? 'جهاز مستقبل (Web)' : 'Receiver Device',
        deviceType: 'web',
      });
      if (data.success && data.code && data.roomId) {
        setGroupCode(data.code);
        setRoomId(data.roomId);
        if (Array.isArray(data.peers)) {
          setMembers(
            data.peers.map((p) => ({
              id: p.id,
              name: p.id === peerId ? `${p.name} (${isAr ? 'أنت' : 'You'})` : p.name,
              deviceType: p.deviceType || 'web',
            }))
          );
        }
        if (data.sharedFile) {
          setLiveSharedFile(data.sharedFile);
        }
        setJoined(true);
        soundEffects.playConnected();
      } else {
        setErrorMsg(
          data.message ||
            (isAr ? 'لم يتم العثور على غرفة بث بهذا الرمز' : 'Broadcast room not found')
        );
      }
    } catch {
      setErrorMsg(
        isAr ? 'تعذر الاتصال بالخادم، حاول مجدداً' : 'Server unreachable, please retry'
      );
    } finally {
      setIsJoining(false);
    }
  };

  const handleUploadNewSingleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsPreparingRoom(true);
    setErrorMsg(null);
    try {
      const uploaded = await shareService.uploadRawFile(file, 'Unified QR Broadcast');
      const cat = detectCategory(file.name, file.type);
      const newSharedFile: SharedFile = {
        id: `qrgrp-${Date.now()}`,
        serverFileId: uploaded.id,
        name: uploaded.name,
        size: uploaded.size,
        sizeFormatted: formatBytes(uploaded.size),
        category: cat === 'videos' ? 'video' : cat === 'music' ? 'audio' : cat,
        extension: (uploaded.name.split('.').pop() || 'FILE').toUpperCase(),
        date: isAr ? 'الآن' : 'Now',
        url: uploaded.downloadUrl,
        iconType: 'doc',
        downloadCount: 0,
      };
      setChosenFile(newSharedFile);
      await startBroadcastRoomForFile(newSharedFile);
      soundEffects.playConnected();
    } catch {
      setErrorMsg(
        isAr ? 'تعذر رفع الملف إلى الخادم، حاول بملف أصغر' : 'Failed to upload file to server'
      );
      setIsPreparingRoom(false);
    } finally {
      e.target.value = '';
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const unifiedBroadcastUrl = `${origin}/?group=${encodeURIComponent(groupCode)}${
    liveSharedFile?.id ? `&file=${encodeURIComponent(liveSharedFile.id)}` : ''
  }`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(groupCode);
    soundEffects.playClick();
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(unifiedBroadcastUrl);
    soundEffects.playClick();
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleReceiverDownload = () => {
    if (!liveSharedFile) return;
    soundEffects.playComplete();
    shareService.downloadServerFile(liveSharedFile.id, liveSharedFile.name);
    setDownloadedNotice(true);
    setTimeout(() => setDownloadedNotice(false), 3000);

    // Record received transfer in history with exact timestamp
    if (onRecordHistory) {
      const cat = detectCategory(liveSharedFile.name, liveSharedFile.type);
      onRecordHistory(
        {
          id: `rcv-${Date.now()}`,
          serverFileId: liveSharedFile.id,
          name: liveSharedFile.name,
          size: liveSharedFile.size,
          sizeFormatted: formatBytes(liveSharedFile.size),
          category: cat,
          extension: (liveSharedFile.name.split('.').pop() || 'FILE').toUpperCase(),
          date: isAr ? 'الآن' : 'Now',
          url: liveSharedFile.downloadUrl,
          iconType: 'doc',
        },
        isAr ? `بث QR جماعي #${groupCode}` : `QR Group #${groupCode}`,
        'received'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in overflow-y-auto pb-24">
      <input
        ref={uploadInputRef}
        type="file"
        onChange={handleUploadNewSingleFile}
        className="hidden"
      />

      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950/95 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="p-2 rounded-xl bg-slate-900 text-slate-300 hover:text-white"
          title={isAr ? 'رجوع' : 'Back'}
        >
          <ArrowRight size={20} className={isAr ? '' : 'rotate-180'} />
        </button>

        <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
          <QrCode size={18} className="text-purple-400" />
          <span>
            {isAr ? 'المشاركة الجماعية بكود QR موحد' : 'Unified QR Group Broadcast'}
          </span>
        </h3>

        <button
          onClick={onClose}
          type="button"
          className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white"
          title={isAr ? 'إغلاق' : 'Close'}
        >
          <X size={18} />
        </button>
      </div>

      {/* Mode Switcher Bar */}
      <div className="max-w-lg mx-auto w-full px-4 pt-4">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveMode('create');
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeMode === 'create'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Radio size={14} />
            <span>{isAr ? 'بث ملف لعدة أجهزة (QR موحد)' : 'Broadcast File (QR)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMode('join');
              setJoined(false);
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeMode === 'join'
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users size={14} />
            <span>{isAr ? 'استقبال عبر رمز الغرفة' : 'Join Broadcast'}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 max-w-lg mx-auto w-full p-4 space-y-4">
        {activeMode === 'join' && !joined ? (
          <div className="w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-cyan-500/15 text-cyan-400 flex items-center justify-center mx-auto border border-cyan-500/30">
              <Users size={30} />
            </div>
            <div>
              <h4 className="text-base font-bold text-white mb-1">
                {isAr ? 'انضمام لغرفة البث الجماعي' : 'Join Group Broadcast'}
              </h4>
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'أدخل الرمز المكون من 6 أرقام أو امسح كود QR الموحد على جهاز المرسل لتنزيل الملف مباشرة'
                  : 'Enter the 6-digit PIN or scan the unified QR code from the host device'}
              </p>
            </div>

            <input
              type="text"
              maxLength={6}
              value={inputCode}
              onChange={(e) => {
                setInputCode(e.target.value.replace(/\D/g, ''));
                setErrorMsg(null);
              }}
              placeholder={isAr ? 'مثال: 781942' : 'e.g. 781942'}
              className="w-full text-center tracking-widest font-mono tabular-nums text-2xl font-bold p-3.5 rounded-2xl bg-slate-950 border border-slate-700 text-cyan-400 focus:outline-none focus:border-cyan-500"
            />

            {errorMsg && <p className="text-xs text-rose-400 font-semibold">{errorMsg}</p>}

            <button
              onClick={() => joinRoomWithCode(inputCode)}
              disabled={isJoining}
              type="button"
              className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isJoining && <Loader2 size={16} className="animate-spin" />}
              <span>{isJoining ? (isAr ? 'جاري الانضمام...' : 'Joining...') : isAr ? 'انضمام واستلام الملف الآن' : 'Join & Receive File'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Host File Picker / Switcher */}
            {activeMode === 'create' && (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <FileCheck2 size={15} className="text-purple-400" />
                    <span>{isAr ? 'الملف الموحد للبث الجماعي:' : 'Unified Broadcast File:'}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Upload size={13} />
                    <span>{isAr ? 'رفع ملف من الجهاز' : 'Upload File'}</span>
                  </button>
                </div>

                {availableFiles.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {availableFiles.slice(0, 8).map((f) => {
                      const isSelected = chosenFile?.id === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            soundEffects.playClick();
                            setChosenFile(f);
                            startBroadcastRoomForFile(f);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-purple-500 text-white border-purple-400 shadow-sm'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {f.name.length > 22 ? `${f.name.slice(0, 19)}...` : f.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Unified QR & Live Counters Card */}
            <div className="bg-slate-900 border border-purple-500/30 rounded-3xl p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>{isAr ? 'بث QR موحد نشط' : 'Unified QR Live'}</span>
                </span>

                <button
                  onClick={handleCopyCode}
                  type="button"
                  className="flex items-center gap-1.5 text-xs font-mono font-bold text-purple-300 hover:text-white px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer"
                >
                  <span>PIN: {groupCode}</span>
                  {copiedCode ? (
                    <Check size={13} className="text-emerald-400" />
                  ) : (
                    <Copy size={13} />
                  )}
                </button>
              </div>

              {/* Unified QR Code Display */}
              <div className="flex flex-col items-center justify-center gap-3">
                {isPreparingRoom ? (
                  <div className="w-48 h-48 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center gap-2">
                    <Loader2 size={28} className="animate-spin text-purple-400" />
                    <span className="text-xs text-slate-400">
                      {isAr ? 'جاري تجهيز كود QR الموحد...' : 'Generating Unified QR...'}
                    </span>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-3xl bg-white shadow-2xl border-4 border-purple-500/30">
                    <QrCanvas value={unifiedBroadcastUrl} size={184} />
                  </div>
                )}

                <p className="text-[11px] text-slate-400 text-center max-w-xs">
                  {isAr
                    ? 'يمكن لأي عدد من الأجهزة مسح هذا الكود الموحد في نفس الوقت لاستلام وتنزيل الملف فوراً'
                    : 'Multiple devices can scan this single unified QR code simultaneously to receive the file'}
                </p>
              </div>

              {/* Live Metrics: Connected Devices Count + Live Downloads Count */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                  <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mb-0.5">
                    <Smartphone size={13} className="text-cyan-400" />
                    <span>{isAr ? 'الأجهزة المتصلة' : 'Connected Devices'}</span>
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-cyan-400">
                    {members.length}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                  <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mb-0.5">
                    <Download size={13} className="text-emerald-400" />
                    <span>{isAr ? 'التنزيلات الحية' : 'Live Downloads'}</span>
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-emerald-400">
                    {liveSharedFile?.downloadCount ?? 0}
                  </div>
                </div>
              </div>

              {/* Attached File Summary + Direct Receiver Download */}
              {liveSharedFile && (
                <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {liveSharedFile.name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                        {formatBytes(liveSharedFile.size)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedLink ? (
                        <Check size={13} className="text-emerald-400" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>{copiedLink ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleReceiverDownload}
                    className="w-full min-h-[44px] py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer"
                  >
                    <Download size={16} />
                    <span>
                      {downloadedNotice
                        ? isAr
                          ? 'تم بدء التنزيل وتسجيله!'
                          : 'Download Started!'
                        : isAr
                        ? 'تنزيل الملف الموحد الآن'
                        : 'Download Broadcast File'}
                    </span>
                  </button>
                </div>
              )}

              {/* Live Connected Devices List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">
                    {isAr ? 'قائمة الأجهزة داخل غرفة البث:' : 'Devices in Broadcast Room:'}
                  </span>
                  <span className="text-[10px] text-slate-500 flex items-center gap-1">
                    <RefreshCw size={11} className="animate-spin" />
                    <span>{isAr ? 'تحديث مباشر' : 'Live Sync'}</span>
                  </span>
                </div>

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="font-bold text-white">{m.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">{m.deviceType}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-400 text-center font-semibold">{errorMsg}</p>
            )}

            {/* Host Confirmation / History Log Button */}
            {activeMode === 'create' && (
              <button
                onClick={() => {
                  onBroadcastToGroup(groupCode, chosenFile || undefined);
                  soundEffects.playClick();
                }}
                type="button"
                className="w-full min-h-[48px] py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-500 hover:from-purple-500 hover:to-indigo-400 text-white font-black text-xs transition-all shadow-lg shadow-purple-500/20 active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send size={16} />
                <span>
                  {isAr
                    ? 'تسجيل الإرسال الجماعي في سجل النقل'
                    : 'Broadcast & Log to History'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
