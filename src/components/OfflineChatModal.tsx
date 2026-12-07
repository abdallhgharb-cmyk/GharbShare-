import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  ArrowRight,
  Send,
  CheckCheck,
  Radio,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { soundEffects } from '../utils/audio';
import { shareService } from '../services/shareService';

interface ChatMessage {
  id: string;
  sender: 'me' | 'peer' | 'system';
  senderName?: string;
  text: string;
  timestamp: string;
}

interface OfflineChatModalProps {
  onClose: () => void;
  peerName?: string;
}

const CHAT_STORAGE_KEY = 'gharb_offline_chat_v2';

const DEFAULT_MESSAGES: ChatMessage[] = [
  {
    id: 'm-welcome',
    sender: 'system',
    text: 'جاهز للمحادثة المحلية: أنشئ غرفة أو انضم برمز PIN لتبادل الرسائل الفورية مع جهاز آخر على الشبكة.',
    timestamp: '--:--',
  },
];

export const OfflineChatModal: React.FC<OfflineChatModalProps> = ({
  onClose,
  peerName = 'Gharb Peer',
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_MESSAGES;
    } catch {
      return DEFAULT_MESSAGES;
    }
  });
  const [inputText, setInputText] = useState('');
  const [peerId] = useState(() => `chat-${Math.random().toString(36).substring(2, 8)}`);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [connectedPeersCount, setConnectedPeersCount] = useState(0);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const listBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-100)));
    } catch {}
    listBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Create real Express signaling room automatically for immediate pairing
  const handleCreateChatRoom = async () => {
    setIsConnecting(true);
    setRoomError(null);
    try {
      const res = await shareService.createSignalingRoom({
        peerId,
        peerName: 'Gharb Chat Host',
        deviceType: 'web',
      });
      if (res.success && res.roomId && res.code) {
        setRoomId(res.roomId);
        setRoomCode(res.code);
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            sender: 'system',
            text: `تم فتح غرفة محادثة حية برمز PIN: ${res.code} — شاركه مع الجهاز الآخر للانضمام.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      setRoomError('تعذر الاتصال بخادم الإشارات المحلي — تعمل المحادثة في وضع التخزين المحلي.');
    } finally {
      setIsConnecting(false);
    }
  };

  useEffect(() => {
    handleCreateChatRoom();
  }, []);

  const handleJoinRoom = async () => {
    const clean = joinCodeInput.replace(/\D/g, '').trim();
    if (clean.length < 6) return;
    setIsConnecting(true);
    setRoomError(null);
    try {
      const res = await shareService.joinSignalingRoom({
        code: clean,
        peerId,
        peerName: 'Gharb Chat Peer',
        deviceType: 'web',
      });
      if (res.success && res.roomId && res.code) {
        setRoomId(res.roomId);
        setRoomCode(res.code);
        setConnectedPeersCount(Math.max(0, (res.peers?.length || 1) - 1));
        setJoinCodeInput('');
        soundEffects.playConnected();
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-join-${Date.now()}`,
            sender: 'system',
            text: `تم الاتصال بغرفة المحادثة #${res.code} بنجاح.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else {
        setRoomError(res.message || 'رمز الغرفة غير صحيح');
      }
    } catch {
      setRoomError('تعذر الانضمام لغرفة المحادثة');
    } finally {
      setIsConnecting(false);
    }
  };

  // Poll incoming peer chat messages from Express signaling queue
  useEffect(() => {
    if (!roomId) return;
    const timer = setInterval(async () => {
      try {
        const res = await shareService.pollRoomSignals(roomId, peerId);
        if (Array.isArray(res.peers)) {
          setConnectedPeersCount(res.peers.filter((p) => p.id !== peerId).length);
        }
        if (Array.isArray(res.signals)) {
          const incoming: ChatMessage[] = [];
          res.signals.forEach((sig) => {
            if (sig.data?.type === 'chat-message' && sig.data?.id && !seenMsgIdsRef.current.has(sig.data.id)) {
              seenMsgIdsRef.current.add(sig.data.id);
              incoming.push({
                id: sig.data.id,
                sender: 'peer',
                senderName: sig.data.senderName || peerName,
                text: String(sig.data.text || ''),
                timestamp:
                  sig.data.timestamp ||
                  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              });
            }
          });
          if (incoming.length > 0) {
            soundEffects.playConnected();
            setMessages((prev) => [...prev, ...incoming]);
          }
        }
      } catch {
        // Ignore transient polling hiccups
      }
    }, 1600);
    return () => clearInterval(timer);
  }, [roomId, peerId, peerName]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const msgId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    seenMsgIdsRef.current.add(msgId);
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const text = inputText.trim();

    const newMsg: ChatMessage = {
      id: msgId,
      sender: 'me',
      text,
      timestamp,
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
    soundEffects.playClick();

    if (roomId) {
      try {
        await shareService.sendRoomSignal({
          roomId,
          fromPeerId: peerId,
          toPeerId: '*',
          signalData: {
            type: 'chat-message',
            id: msgId,
            senderName: 'غارب شار',
            text,
            timestamp,
          },
        });
      } catch {
        // Message remains in local transcript even if relay temporarily unreachable
      }
    }
  };

  const handleLoopbackTest = async () => {
    const pingId = `ping-${Date.now()}`;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (roomId) {
      try {
        const res = await shareService.sendRoomSignal({
          roomId,
          fromPeerId: peerId,
          toPeerId: peerId,
          signalData: {
            type: 'chat-message',
            id: pingId,
            senderName: 'Express Relay Loopback',
            text: `اختبار صدى القناة الحقيقي ناجح عبر الغرفة #${roomCode}`,
            timestamp,
          },
        });
        if (res.success) {
          soundEffects.playClick();
          return;
        }
      } catch {}
    }
    setMessages((prev) => [
      ...prev,
      {
        id: pingId,
        sender: 'system',
        text: 'تم فحص قناة المحادثة محلياً.',
        timestamp,
      },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white animate-in fade-in select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-900 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onClose}
          type="button"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900"
          title="رجوع"
        >
          <ArrowRight size={22} />
        </button>

        <div className="text-center">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
            <MessageSquare size={16} className="text-amber-500 dark:text-amber-400" />
            <span>محادثة P2P الفورية (Express Signaling)</span>
          </h3>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            {roomCode ? `غرفة #${roomCode} · أجهزة متصلة: ${connectedPeersCount}` : `وضع محلي · ${peerName}`}
          </span>
        </div>

        <button
          onClick={() => setMessages(DEFAULT_MESSAGES)}
          type="button"
          className="min-h-[40px] text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer"
        >
          تنظيف
        </button>
      </div>

      {/* P2P Room Pairing & Loopback Bar */}
      <div className="max-w-lg mx-auto w-full px-4 pt-3">
        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
              <Radio size={14} className="text-amber-500" />
              <span>رمز الغرفة: {roomCode || '---'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLoopbackTest}
                className="min-h-[36px] px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-bold text-[11px] cursor-pointer"
              >
                اختبار الصدى عبر الخادم
              </button>
              <button
                type="button"
                disabled={isConnecting}
                onClick={handleCreateChatRoom}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                title="تحديث رمز الغرفة"
              >
                <RefreshCw size={14} className={isConnecting ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <KeyRound size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={6}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder="انضمام لغرفة جهاز آخر (PIN 6 أرقام)"
                className="w-full min-h-[40px] pr-8 pl-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="button"
              disabled={joinCodeInput.length < 6 || isConnecting}
              onClick={handleJoinRoom}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
            >
              انضمام
            </button>
          </div>
          {roomError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{roomError}</p>}
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 max-w-lg mx-auto w-full p-4 overflow-y-auto space-y-3">
        {messages.map((msg) => {
          if (msg.sender === 'system') {
            return (
              <div key={msg.id} className="text-center">
                <span className="inline-block px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300">
                  {msg.text}
                </span>
              </div>
            );
          }

          const isMe = msg.sender === 'me';
          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-start' : 'items-end'}`}>
              <div
                className={`max-w-[82%] p-3 rounded-2xl text-xs font-semibold leading-relaxed shadow-md ${
                  isMe
                    ? 'bg-amber-500 text-slate-950 rounded-br-xs'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-bl-xs'
                }`}
              >
                {!isMe && msg.senderName && (
                  <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mb-0.5">
                    {msg.senderName}
                  </div>
                )}
                <div>{msg.text}</div>
                <div
                  className={`flex items-center justify-end gap-1 text-[10px] font-mono tabular-nums mt-1 ${
                    isMe ? 'text-amber-950' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span>{msg.timestamp}</span>
                  {isMe && <CheckCheck size={12} />}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={listBottomRef} />
      </div>

      {/* Chat Input Bar */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-900 bg-white/95 dark:bg-slate-950/95 max-w-lg mx-auto w-full">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="اكتب رسالة مباشرة عبر غرفة P2P..."
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md active:scale-95 transition-all cursor-pointer"
          >
            <Send size={18} className="rotate-180" />
          </button>
        </form>
      </div>
    </div>
  );
};
